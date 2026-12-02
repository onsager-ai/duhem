#!/usr/bin/env bash
set -euo pipefail

# Run this from any empty directory with the pinned duhem CLI on PATH.
test -z "$(find . -mindepth 1 -maxdepth 1 -print -quit)" || {
  echo 'Run this example from an empty directory.' >&2
  exit 2
}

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
duhem run duhem.yml

# Change only the expected value. A passing process must now produce a failed
# verdict naming the assertion; the CLI must return nonzero for that verdict.
sed -i 's/outputs.stdout == "Hello, Duhem!"/outputs.stdout == "Hello, world!"/' duhem.yml
if duhem run duhem.yml > failing-run.txt 2>&1; then
  echo 'Expected the changed assertion to fail.' >&2
  cat failing-run.txt >&2
  exit 1
fi
grep -F 'fail  $steps.greeting.outputs.stdout == "Hello, world!"' failing-run.txt
echo 'Confirmed: the changed assertion fails with a nonzero exit.'
