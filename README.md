# WriteCraft

WriteCraft is a local-first writing workspace for refining your own text. It follows a simple idea: you bring the meaning, and the tool helps with expression.

This v1 establishes the Step 1 foundation for a customizable AI writing assistant: a dual-pane workspace, style/tone controls, lexical controls, and a non-destructive comparison workflow.

## Core principles

- **User-led writing** – The draft comes from you. The tool does not generate new ideas or claims.
- **No hallucinated facts** – The current engine uses deterministic, rule-based edits only (cleanup, filler removal, contraction/formality adjustments, and simple tone hints).
- **Non-destructive** – The original stays on the left. The refined version is generated on the right and can be copied, reverted, or swapped in only when you choose.

## Features

- **Dual-pane editor** – Original and refined text side by side.
- **Style & tone controls** – Tone, intent, length, and formality settings.
- **Lexical/cleanup controls** – Filler phrase removal, spacing fixes, contraction adjustment, passive-voice hints.
- **Checks & notes** – Basic review notes (long sentences, passive-voice hints, repeated sentence starts).
- **Compare workflow** – Copy refined text, revert to last generated version, or use refined as original.
- **Local-only** – Saved in your browser (LocalStorage). No upload.
- **Offline-ready** – Manifest + service worker.
- **Dark/light mode**.

## Notes on this version

This is a foundation build (Step 1). It intentionally uses a local deterministic engine so it works immediately and respects the “no new facts / no hallucinations” constraint. A future version can plug in an AI provider behind the same controls while keeping the same non-destructive workflow.

## Run locally

Open `index.html` in a modern browser.

## License

This project is licensed under the [MIT License](LICENSE).
