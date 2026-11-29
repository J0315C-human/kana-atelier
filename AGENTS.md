# Repository Guidelines



## Project Structure & Module Organization

This is a small, static browser application written in strict TypeScript:

- `index.html` contains the page structure and accessible controls.
- `app.ts` coordinates quiz state, answer timing, and page controls.
- `scripts/` contains the kana catalog, progress storage and adaptive selection, settings, and stats rendering.
- `styles/` contains the shared theme and layout, header, settings dialog, quiz, and progress styles. Keep responsive rules with their section.
- `package.json` defines local development and validation scripts.

There are currently no dedicated test or asset directories. Keep new functionality close to the feature it supports unless the file becomes difficult to navigate.

## App Architecture, Flow, and Intention

Kana Atelier is a focused, client-side kana-recall trainer. It should stay fast, private, dependency-light, and easy to understand: all quiz data and progress remain in the browser, and there is no server or account layer.

- `scripts/kana.ts` owns the canonical kana dataset, hiragana-to-katakana conversion, and accepted romaji aliases.
- `data/words.ts` contains the frequency-ranked hiragana and katakana word lists. The upstream data notice is in `data/wordfreq-NOTICE.md`.
- `scripts/words.ts` segments word prompts, matches romaji variants, and aligns mistakes to individual kana units.
- `scripts/progress.ts` owns adaptive selection, attempt recording, combined and per-script summaries, response times, and progress persistence.
- `scripts/settings.ts` owns quiz mode, answer speed, font selection and preloading, and settings persistence.
- `scripts/stats-view.ts` renders progress, missed answers, and sortable per-symbol stats.
- `scripts/mistake-analysis.ts` tracks repeated answers and possible kana mix-ups by script. Its versioned counters live in the progress record and are rebuilt from saved responses when the cache is missing or invalid.
- `app.ts` connects these pieces to the quiz controls. The browser loads `dist/app.js` as an ES module from `index.html`. Shared quiz types live in `scripts/quiz-types.ts`, and saved progress types and readers live in `scripts/progress-data.ts`.
- `index.html` provides the semantic page structure and controls. Keep labels, focus targets, and live feedback accessible when changing the interface.
- `styles/base.css` defines the shared visual system and page layout. Keep mobile behavior usable when editing section styles.

Character and Word mode share question-level attempts, streaks, history, and per-symbol stats. Character mode checks complete correct answers immediately, incorrect guesses after a pause, and either answer when the learner presses Enter. Word mode checks answers only when the learner presses Enter. Correct answers then advance automatically. An incorrect submission shows the expected reading and waits for Next or Enter. Word questions award per-occurrence credit when the best alignments agree.

The quiz starts paused behind a Begin control. Pausing hides the question and answer, and Unpause restores the current question. Hidden quiz content stays in the layout so the panel has the same height in both states; mark it inert while paused. Answer timing and pending quiz transitions pause while practice is paused, Settings is open, the tab is hidden, or the answer field is outside the viewport.

The selected script filters all displayed progress. Both scripts uses combined totals; Hiragana and Katakana use their own attempts, accuracy, streaks, mistake history, and symbol stats. Adaptive question weighting still uses combined symbol stats.

Progress uses the v3 localStorage key and starts fresh when upgrading from v2. Per-symbol accuracy, speed, and adaptive weighting use the canonical hiragana as the symbol key. Settings use the v2 key and store the Accuracy/Speed view and symbol sort direction. Each response stores `timeToAnswer` in milliseconds, capped at 60 seconds. Speed uses correct responses only, allocates word time equally across its kana units, and maps average seconds to bar fill with `100 / (1 + (seconds / 4)²)`.

When extending the app, favor small state transitions and explicit UI updates over introducing a framework or broad abstraction. Preserve the distinction between a completed correct answer and an incorrect answer awaiting acknowledgement, since that distinction controls keyboard behavior and user pacing.

## Build, Test, and Development Commands

- `npm ci` installs the TypeScript compiler. Use Node.js 18 or later and Python 3.
- `npm run build` compiles the browser modules into `dist/`. Serve that directory alongside `index.html` and `styles/`.
- `npm run start:local` builds the app and starts Python’s static server at `http://localhost:4173`.
- `npm start` is an alias for `start:local`.
- `npm run dev` starts the same local server for development.
- `npm run check` type-checks all TypeScript sources without emitting JavaScript.

The application uses native browser modules and has no runtime dependencies. Rebuild after editing TypeScript while the static server is running. After UI changes, open the local server in a browser and verify both Hiragana and Katakana modes, keyboard behavior, and persistence after reload.

## Coding Style & Naming Conventions

Use two-space indentation in HTML, CSS, and TypeScript. Prefer plain browser APIs and small, focused functions. Use `camelCase` for TypeScript variables/functions, kebab-case for CSS classes and IDs, and descriptive data attributes such as `data-script`. Keep user-facing text concise and accessible; preserve existing labels, focus behavior, and `aria-live` feedback.
Keep code optimally human-readable, cleanly formatted, and clearly commented. Add empty lines between logical sections when it would improve readability.
Use good coding guidelines, separation of concerns, "do one thing and do it well", functional style when possible.
Less code is good, opt for simplicity and elegance.

## Testing Guidelines

There is no test framework currently. Run `npm run check` before committing. Manually test correct auto-submit, incorrect-answer confirmation, Enter-to-advance, font switching, script switching, adaptive stats, history, reset progress, and localStorage persistence.

## Known Issues

The browser issues below were reproduced in Chrome. The Word mode examples were verified against the bundled prompts and answer matcher.

1. **Multiple tabs can lose or restore saved progress.** Open two tabs on the same origin before answering, submit one answer in each, then reload. Only one attempt is saved. If one tab uses Reset Progress, submitting an answer in the other tab can restore the cleared attempts. Each tab loads progress once and writes its entire in-memory snapshot on every answer. [Progress persistence](scripts/progress.ts)
2. **A full storage quota freezes the quiz.** In a disposable browser profile, fill the app origin’s `localStorage` to its quota, then submit an answer. The field stays editable, feedback stays blank, and the quiz stops accepting answers. `progress.record()` appends responses indefinitely and can throw `QuotaExceededError` after the question is locked, before the UI shows feedback or schedules the next question. [Quiz submission](app.ts) · [Progress persistence](scripts/progress.ts)
3. **Character mode grades unfinished IME composition.** On the `あ` prompt, start composing `z` in the answer field and leave it uncommitted past the auto-check delay. The quiz records a mistake before composition ends. The Enter handler checks `isComposing`, while the input handler still triggers automatic grading. [Input handling](app.ts)
4. **Word mode rejects some macron readings.** Submit `kyō` for `きょう` or `kekkō` for `けっこう`. Both are marked wrong, while `kyou` and `kekkou` pass. `kōhī` passes for `コーヒー` because normalization expands `ō` to `oo`. That expansion misses long vowels spelled `ou`. [Word matching](scripts/words.ts) · [Library of Congress romanization table, section 2.5](https://www.loc.gov/catdir/cpso/romanization/japanese.pdf)
5. **Word mode gives the wrong reading for `それでは`.** Submit `soredewa` and the quiz marks it wrong, displaying `soredeha` as the expected answer. The contextual reading for the particle `は` is `wa`, which the app currently adds only for `こんにちは` and `こんばんは`. [Contextual word readings](scripts/words.ts) · [Library of Congress romanization table, section 2.3.1](https://www.loc.gov/catdir/cpso/romanization/japanese.pdf)

## Commit & Pull Request Guidelines

Use short imperative commit subjects, for example `Add kana history panel`. Pull requests should explain the user-facing change, list verification steps, and include screenshots or a short screen recording for visual changes. Mention any localStorage schema changes and keep unrelated cleanup out of feature commits.

## Security & Configuration Tips

Progress is intentionally stored only in browser localStorage; do not add a database or transmit quiz data without an explicit product decision. Avoid storing secrets in this repository. Keep the app static and dependency-light unless a new requirement justifies a change.
