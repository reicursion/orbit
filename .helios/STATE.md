# Project State — Orbit

- **Project**: `reicursion/orbit`
- **Purpose**: Personal all-in-one life management app (web, iOS, and edge components)
- **Tech Stack**: `web/` (zero-build Preact + vanilla JS + Firebase Hosting/Auth/Firestore + optional lazy-loaded Firebase AI Logic), `ios/` (Swift), `edge/` (Edge new-tab extension), `tests/`, GitHub Actions workflows
- **Current Milestone**: SPayLater and the Bills view in Money, and Comet's study plan, on `app-65`. SPayLater's dates and payments are in `later.js` (`tests/later.test.js`); items typed in from a bill live in the `later` collection and never count as spending; marks for its bills use keys that start with `sp-` in `bills`.

## Commands
- **Quick checks (no browser)**: `bash tests/quick.sh` (syntax check, duplicate identifier check, `sw.js` ↔ `index.html` ↔ disk manifest check, and unit tests)
- **Full browser + emulator suite**: `bash tests/run.sh` (requires Playwright and Firebase emulators). `T="fb38 newer"` picks suites, `J=4` sets how many run side by side.
- **Cloud environment bootstrap**: `.agents/environment.json` runs `npx -y firebase-tools@16.0.1 --version && bash tests/quick.sh`
- **PR CI**: `.github/workflows/pr-check.yml` runs `tests/quick.sh` and enforces `sw.js` `app-N` bumps on PRs changing `web/public/`
- **Deploy**: `.github/workflows/update-orbit.yml` deploys `web/` on pushes to `main`

## Architecture & Guardrails
- Follow `CLAUDE.md` rules strictly: every user-visible feature change across `web/`, `ios/`, or `edge/` must update `README.md` in the same PR.
- Keep this public repo general: never commit diagnoses, medicine names, personal entries, secret keys, or script addresses.
- `web/firestore.rules` and Firebase AI Logic / App Check settings do not auto-deploy via `update-orbit.yml`; update them in Firebase Console or via `firebase deploy --only firestore:rules`.
