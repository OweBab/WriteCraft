# WriteCraft

WriteCraft is a customizable AI writing assistant foundation built around a simple principle: **you bring the meaning; the tool helps with expression**.

This repository now contains the **Step 2 frontend scaffold** (React + Vite + TypeScript) for the product.

## Product direction (Step 1)

- Dual-pane, non-conversational writing workspace (Original / Refined)
- User-led rewriting (no prompt/chat black box)
- Granular controls for tone, intent, length, and formality
- Non-destructive comparison workflow
- Strict constraint: **never hallucinate facts or introduce unsupported claims**

## Step 2 scaffold (this repo)

- **React + Vite + TypeScript** (strict TS settings)
- Feature-domain structure:
  - `src/components/editor` – editor panes/workspace
  - `src/components/toolbar` – customization controls
  - `src/features/writing` – domain types/constants
  - `src/services/api` – transform service + env schema
  - `src/store` – global Zustand store
  - `src/styles` – design tokens + global styles
- Global state initialized for text sync, control selection, transform loading/error state, and history stack
- Local deterministic transform service (safe placeholder until a real AI provider is connected)
- Minimal single-screen layout with responsive breakpoints
- Env schema via `src/services/api/env.ts` and `.env.example`

## Getting started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` – start dev server
- `npm run build` – typecheck + production build
- `npm run preview` – preview production build
- `npm run lint` – run oxlint
- `npm run typecheck` – TypeScript project check

## Environment

Copy `.env.example` to `.env` if needed:

```bash
VITE_APP_NAME=WriteCraft
VITE_API_BASE_URL=
VITE_ENABLE_REMOTE_TRANSFORM=false
```

## Notes

The current transform engine is intentionally deterministic and local so the app runs without credentials and preserves the core “no new facts” constraint. The service layer is structured so a remote AI provider can replace it later.

## License

MIT (see [LICENSE](LICENSE)).

## Server API (Steps 10-14)
- Run locally: `cd server && npm install && npm run dev` (http://localhost:8787)
- Frontend dev proxies `/api` to the server (`npm run dev`).
- Endpoints: `GET /api/health`, `GET /api/privacy`, `GET /api/sync/status`, `POST /api/transform` (SSE stream with `?stream=1`), `POST /api/transform/variations`, `POST /api/alternatives/sentence`.
- AI provider keys are server-side only (`server/.env`), never exposed to client bundles.
- Default provider is `local` (deterministic, no external calls). OpenAI-compatible adapter is available via env config.

## Quality checks
- Frontend: `npm run typecheck` / `npm run build`
- Server: `npm --prefix server run check` / `npm --prefix server run eval`

## Deployment notes
- Frontend: static Vite build (`dist/`) suitable for CDN/GitHub Pages.
- Backend: containerize with `server/Dockerfile` or run Node behind a load balancer; set env vars from `server/.env.example`.
- Privacy: requests are processed ephemerally by server default (no text stored in logs). Cloud sync/auth is optional and not configured by default.
