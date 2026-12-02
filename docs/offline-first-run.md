# Offline first run

This check works from an empty directory without a Duhem source checkout or
network access. It uses the released `cli/invoke` action to run the real local
`printf` command and judge its captured output.

## Prerequisites

- Duhem CLI `0.9.7` (`npm install --global duhem@0.9.7`; Node.js 18+ and npm).
- Bash and the standard `find`, `sed`, and `grep` commands.
- A directory with no files in it.

Install the CLI while online, then copy
[`offline-first-run.sh`](./offline-first-run.sh) into an empty directory and
run it there:

```sh
mkdir duhem-offline-check
cd duhem-offline-check
bash /path/to/offline-first-run.sh
```

The script writes `duhem.yml`, validates it, and runs it. The first run prints
`pass` and exits zero. Then it changes the expected greeting while leaving the
local command alone. The second run names the failed output assertion and
returns nonzero; the script checks that behavior and exits zero only when it
observes the expected failure.

No server, browser, API key, or network connection is used by either run.
