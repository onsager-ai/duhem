# Bottom-bar safe-area verification

Install the matching WebKit build with `duhem browser install --engine webkit`. Add
`--with-deps` when the host needs WebKit system libraries.

Run these commands from this directory, with the HTTP server in a separate terminal.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
duhem run --file duhem.yml --browser-engine webkit --browser-device "iPhone 13" --inputs @case.yml
```

The page declares `viewport-fit=cover` and uses the native bottom inset as the
default for `--app-bottom-inset`. The verifier first reads the native inset,
then applies 34 CSS px to the hook and measures the bar, its bottom padding,
the control and its visible text. The expected gaps come from the fixture's
4 px bar padding and 4 px control padding. To exercise a synthetic zero
inset, use `inset: 0`, `control_gap: 4` and `content_gap: 8`.

The trace records the launched WebKit build and emulated device. Native zero
is a supported browser result in this context. The 34 px sample measures the
page's response to an injected CSS value. Installed iPhone Safari and OS
gesture behavior require device evidence.
