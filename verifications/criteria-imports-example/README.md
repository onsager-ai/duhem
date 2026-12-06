# Reuse criteria across two apps

Alpha and Beta import the same [title criterion](shared.yml). Each app binds
its own route and expected title with typed inputs, and its own heading
with a named locator. [Alpha](alpha.yml) also checks its support text.
[Beta](beta.yml) gets all its criteria from the import. The [manifest](duhem.yml)
registers both definitions.

From the repository root, start the local HTTP server and leave it running.

```sh
node verifications/criteria-imports-example/server.mjs
```

In another shell, run the standalone Alpha definition and then the suite.

```sh
example=verifications/criteria-imports-example
url=http://127.0.0.1:47856
duhem validate "$example/alpha.yml"
duhem resolve "$example/alpha.yml" --provenance --inputs base_url="$url"
duhem run --file "$example/alpha.yml" --inputs base_url="$url"
duhem validate "$example/duhem.yml"
duhem resolve "$example/duhem.yml" --provenance --inputs base_url="$url"
duhem run "$example/duhem.yml" --inputs base_url="$url"
```

Override Alpha's expected title to see `SH-1.1` fail while `ALPHA-1.1`
still passes.

```sh
duhem run --file "$example/alpha.yml" --inputs base_url="$url" --inputs title="Wrong title"
```

Resolve output and the recorded run header both include
`definition_provenance`, with a SHA-256 for each imported file and a digest
for the composed definition. The run snapshot contains the effective
criteria in execution order.
