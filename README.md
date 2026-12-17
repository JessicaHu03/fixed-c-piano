# Fixed C Piano

Turn a piano score into fixed-C numbered notation (简谱). Middle C is an undotted **1**, and a black key such as B♭ appears as **♭7** in every key. Octave dots, rhythm lines and aligned staves help you play both hands together.

## Run locally

Install Node.js 22.12 or later, npm, Python 3 and curl. From the project directory, run:

```sh
npm ci
python3 scripts/prepare-scanner.py
npm run build
npm start
```

Open [Fixed C Piano on this computer](http://127.0.0.1:4173/). Choose an image, PDF or uncompressed partwise MusicXML file, or select **Try an example**. Use **Print** for a paper copy. With photos or PDFs, check the notes against the original because recognition can make mistakes.

The setup commands need an internet connection. The scanner downloads roughly 200 MB of models and runtime files into `public/runtime/`. Once built, the app and scanner run locally. MusicXML input works without the scanner download.

On macOS, you can double-click **Start Fixed C Piano.command** after setup. Keep the terminal window open while using the app. Press Control-C to stop the server.

## Development

Run `node --test tests/notation.test.js` to check pitch and rhythm conversion. Run `npm run build` again after changing the source or installing scanner files.

The scanner adapts [Sheetscan](https://github.com/dsalex1/sheetscan) and uses [homr](https://github.com/liebharc/homr), Pyodide, ONNX Runtime Web and PDF.js. The [scanner license](scanner/LICENSE) accompanies the adapted scanner code. Downloaded models and runtimes retain their upstream licenses. The included coi-serviceworker is distributed under the [MIT license](https://github.com/gzuidhof/coi-serviceworker/blob/master/LICENSE).
