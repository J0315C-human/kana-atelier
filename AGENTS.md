# Repository Guidelines

## Agent Work Guidelines

- Keep code optimally human-readable, cleanly formatted, and clearly commented.
- Use good coding guidelines.
- Less code is good, opt for simplicity and elegance.

## Project Structure & Module Organization

This is a small, buildless browser application:

- `index.html` contains the page structure and accessible controls.
- `styles.css` contains the primary visual styles; a small responsive override block lives in `index.html`.
- `app.js` contains the kana dataset, quiz logic, adaptive weighting, localStorage persistence, and rendering.
- `package.json` defines local development and validation scripts.

There are currently no dedicated test or asset directories. Keep new functionality close to the feature it supports unless the file becomes difficult to navigate.

## Build, Test, and Development Commands

- `npm run start:local` starts Python’s static server at `http://localhost:4173`.
- `npm start` is an alias for `start:local`.
- `npm run dev` starts the same local server for development.
- `npm run check` runs `node --check app.js` to validate JavaScript syntax.

No bundler or dependency installation is required. After UI changes, open the local server in a browser and verify both Hiragana and Katakana modes, keyboard behavior, and persistence after reload.

## Coding Style & Naming Conventions

Use two-space indentation in HTML, CSS, and JavaScript. Prefer plain browser APIs and small, focused functions. Use `camelCase` for JavaScript variables/functions, kebab-case for CSS classes and IDs, and descriptive data attributes such as `data-script`. Keep user-facing text concise and accessible; preserve existing labels, focus behavior, and `aria-live` feedback.

## Testing Guidelines

There is no test framework currently. Run `npm run check` before committing. Manually test correct auto-submit, incorrect-answer confirmation, Enter-to-advance, font switching, script switching, adaptive stats, history, reset progress, and localStorage persistence.

## Commit & Pull Request Guidelines

Use short imperative commit subjects, for example `Add kana history panel`. Pull requests should explain the user-facing change, list verification steps, and include screenshots or a short screen recording for visual changes. Mention any localStorage schema changes and keep unrelated cleanup out of feature commits.

## Security & Configuration Tips

Progress is intentionally stored only in browser localStorage; do not add a database or transmit quiz data without an explicit product decision. Avoid storing secrets in this repository. Keep the app static and dependency-light unless a new requirement justifies a change.
