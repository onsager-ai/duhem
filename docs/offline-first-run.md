# Offline first run

This check works from an empty directory without a Duhem source checkout or
network access. It uses the released `cli/invoke` action to run the real local
`printf` command and judge its captured output.

## Prerequisites

- Duhem CLI `0.9.7` (`npm install --global duhem@0.9.7`; Node.js 18+ and npm).
- Bash and the standard `cat`, `sed`, `grep`, and `printf` commands.

Install the CLI while online. In Bash, change into a new, empty directory and
paste this entire block. It leaves both Verification Definitions and the
evidence database in that directory.

```bash
(
  set -e
  shopt -s dotglob nullglob
  entries=(*)
  if (( ${#entries[@]} )); then
    printf '%s\n' 'Run this example from an empty directory.' >&2
    exit 2
  fi

  cat > duhem.yml <<'YAML'
verification: offline-first-run
criteria:
  - id: AC-1
    description: The local greeting is correct.
    checks:
      - id: AC-1.1
        description: Print the expected greeting.
        steps:
          - id: greeting
            uses: cli/invoke
            with:
              command: [printf, 'Hello, Duhem!']
        assertions:
          - $steps.greeting.outputs.stdout == "Hello, Duhem!"
YAML

  duhem validate duhem.yml
  duhem run duhem.yml --no-live --no-env-file --db ./evidence.db

  # Keep the command the same and change only the expected greeting.
  sed 's/outputs.stdout == "Hello, Duhem!"/outputs.stdout == "Hello, world!"/' \
    duhem.yml > failing.yml
  if failure=$(duhem run failing.yml --no-live --no-env-file --db ./evidence.db 2>&1); then
    printf '%s\n%s\n' "$failure" 'Expected the changed assertion to fail.' >&2
    exit 1
  else
    status=$?
  fi
  printf '%s\n' "$failure"
  grep -Fq 'fail  $steps.greeting.outputs.stdout == "Hello, world!"' <<< "$failure"
  printf 'Failing run exited with status %s.\n' "$status"
)
```

The first run exits with status zero. The second run prints the failed
assertion and exits with status 1. The block succeeds after confirming that
the second run exited nonzero and reported the changed assertion.

```text
OK
pass
Scope: 1 of 1 criteria, 1 of 1 checks recorded (1 criteria, 1 checks selected)
Total: 1 checks · 1 passed · 0 failed · 0 inconclusive
fail
Scope: 1 of 1 criteria, 1 of 1 checks recorded (1 criteria, 1 checks selected)
  AC-1::AC-1.1:
    fail  $steps.greeting.outputs.stdout == "Hello, world!"
        (actual "Hello, Duhem!", expected "Hello, world!")
Total: 1 checks · 0 passed · 1 failed · 0 inconclusive
Failing run exited with status 1.
```

No server, browser, API key, or network connection is used by either run.
