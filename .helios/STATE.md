# Project State — Orbit

- **Project**: `reicursion/orbit`
- **Purpose**: Personal all-in-one life management app (web, iOS, and edge components)
- **Tech Stack**: `web/` (zero-build Preact + vanilla JS + Firebase Hosting/Auth/Firestore + optional lazy-loaded Firebase AI Logic), `ios/` (Swift), `edge/` (Edge new-tab extension), `tests/`, GitHub Actions workflows
- **Current Milestone**: Bucket Markdown notes, improved Look back layouts, automatic daily spending comparisons, and Analysis-only Ask Orbit are pushed to `main`; the `app-61` deployment is pending in GitHub Actions.

## Commands
- **Quick checks (no browser)**: `bash tests/quick.sh` (syntax check, duplicate identifier check, `sw.js` ↔ `index.html` ↔ disk manifest check, and unit tests)
- **Full browser + emulator suite**: `bash tests/run.sh` (requires Playwright and Firebase emulators)
- **Cloud environment bootstrap**: `.agents/environment.json` runs `npx -y firebase-tools@16.0.1 --version && bash tests/quick.sh`
- **PR CI**: `.github/workflows/pr-check.yml` runs `tests/quick.sh` and enforces `sw.js` `app-N` bumps on PRs changing `web/public/`
- **Deploy**: `.github/workflows/update-orbit.yml` deploys `web/` on pushes to `main`

## Architecture & Guardrails
- Follow `CLAUDE.md` rules strictly: every user-visible feature change across `web/`, `ios/`, or `edge/` must update `README.md` in the same PR.
- Keep this public repo general: never commit diagnoses, medicine names, personal entries, secret keys, or script addresses.
- `web/firestore.rules` and Firebase AI Logic / App Check settings do not auto-deploy via `update-orbit.yml`; update them in Firebase Console or via `firebase deploy --only firestore:rules`.
