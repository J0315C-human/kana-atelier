# Kana Atelier

Practice reading hiragana and katakana by typing their romaji. Choose individual characters or whole words in Settings. The quiz gives more practice to kana you miss, and your progress stays in your browser.

## Run locally

You’ll need Node.js 18 or later with npm, and Python 3 available as `python3`.

From the cloned project folder, run:

```sh
npm ci
npm start
```

Open [localhost:4173](http://localhost:4173) and click **Begin**. Press **Ctrl+C** in the terminal to stop the server.

`npm ci` installs the TypeScript compiler at the version pinned in the lockfile. `npm start` compiles the app into `dist/` and starts the local server.

## Work on the app

- `npm run check` type-checks the TypeScript source.
- `npm run build` recompiles the app. If the server is already running, run this after editing TypeScript and refresh the browser.
