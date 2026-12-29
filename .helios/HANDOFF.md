# Repo Session Handoff — Orbit

- **Date**: 2026-12-29
- **Outgoing Agent**: Antigravity
- **Session Goal**: Set up cloud environment for `reicursion/orbit`, ship 5 core engineering & UX improvements, and integrate opt-in Gemini analysis via Firebase AI Logic.

## Completed
- **Cloud environment setup (PR #20, merged)**: Added `.agents/environment.json` to pre-cache `firebase-tools@16.0.1` and run `bash tests/quick.sh` on boot.
- **Portable browser & emulator tests (PR #21, merged)**: Added `tests/pw.js` and replaced all hardcoded `/home/claude` and `/opt/node22` paths across `tests/run.sh`, `tests/all.sh` (added `fb36`, `fb37`), `tests/serve.js`, `tests/ui.test.js`, `tests/fb*.test.js`, `tests/newer.test.js`, `tests/shots.test.js`, `ios/tests/swift.js`, and `ios/tests/ios.test.js`.
- **Automated cache & PR checks (PR #21, merged)**: Added `sw.js` `FILES` ↔ `index.html` ↔ disk verification to `tests/quick.sh`, and created `.github/workflows/pr-check.yml` to run `tests/quick.sh` and enforce `app-N` bumps when `web/public/` changes.
- **Startup performance (PR #21, merged)**: Updated `web/public/store.js` for progressive readiness (ready once 7 core Today collections load; secondary collections stream in behind) and added `defer` to body scripts in `web/public/index.html`.
- **Firestore rules optimization & hardening (PR #21, merged)**: Cached partner UID (`with`) in `web/public/pair.js` and hardened `web/firestore.rules` so `linked(owner)` short-circuits in 1 `get()` with safe `codes/{code}` fallback, strict `isValidCode` validation, and explicit default-deny.
- **UX & Comet polish (PR #21, merged)**: Added desktop shortcuts (`/` to focus Catch it, `1`–`9` to switch visible tabs) in `web/public/find.js`; surfaced due Comet flashcards in Today's Daily briefing via `web/public/decks.js` and `web/public/report.js`; updated `README.md`.
- **Opt-in Gemini analysis via Firebase AI Logic (PR #21 + follow-ups through `app-46`)**:
  - Vendored self-hosted Firebase 13.5.1 modular ESM bundles (`web/public/lib/firebase-app.js`, `web/public/lib/firebase-app-check.js`, `web/public/lib/firebase-ai.js`) with zero external imports, lazy-loaded on demand in `web/public/ai.js`.
  - Added streaming `gemini-3.8-flash` analysis (Gemini Developer API) to **Health → Mental** (`web/public/report.js`) and **Look back → Analysis** (`web/public/ai.js`, `web/public/app.js`), preserving manual **Copy for Claude** as a fallback.
  - Wired `ReCaptchaEnterpriseProvider` + `useLimitedUseAppCheckTokens: true` in `web/public/ai.js`, updated CSP and `Referrer-Policy: strict-origin-when-cross-origin` in `web/firebase.json`, and surfaced concise error details for both Firestore and Gemini failures.

## Key Decisions Made
- Preserved Orbit's zero-build, offline-first architecture by vendoring official Firebase 13.5.1 browser ESM bundles under `web/public/lib/` and lazy-loading them via dynamic `import()` only when the user clicks **Analyze with Gemini**.
- Kept App Check activation out of `web/public/store.js` (Cloud Firestore was unenforced in App Check so Orbit web, iOS, and Comet stay unblocked, while Firestore remains protected by Firebase Auth + `firestore.rules`).
- Kept all `.helios/` files strictly engineering-focused for this public repository.

## Files Touched
- `.agents/environment.json`, `.github/workflows/pr-check.yml`, `README.md`
- `tests/pw.js`, `tests/quick.sh`, `tests/run.sh`, `tests/all.sh`, `tests/serve.js`, `tests/ui.test.js`, `tests/shots.test.js`, `tests/newer.test.js`, `tests/fb*.test.js`, `ios/tests/ios.test.js`, `ios/tests/swift.js`
- `web/firebase.json`, `web/firestore.rules`
- `web/public/ai.js`, `web/public/app.js`, `web/public/decks.js`, `web/public/find.js`, `web/public/index.html`, `web/public/pair.js`, `web/public/report.js`, `web/public/store.js`, `web/public/sw.js` (`app-46`)
- `web/public/lib/firebase-app.js`, `web/public/lib/firebase-app-check.js`, `web/public/lib/firebase-ai.js`
- `.helios/STATE.md`, `.helios/HANDOFF.md`

## Open Questions / Blockers
- **Firebase AI Logic App Check**: Fraud Defense (reCAPTCHA Enterprise) requires GCP billing enabled to complete App Check attestation; without billing, Firebase AI Logic returns `401` while App Check is enforced. User needs to either (a) unenforce App Check on Firebase AI Logic in Firebase Console, or (b) switch to a free classic reCAPTCHA v3 key (`ReCaptchaV3Provider`).
- **Firestore rules deploy**: Remember to publish the updated `web/firestore.rules` to Firebase (`firebase deploy --only firestore:rules --project orbit-94510` or via Firebase Console).

## Exact Next Step for Incoming Agent
1. Confirm with Rei whether **Analyze with Gemini** works after unenforcing Firebase AI Logic App Check (or switching to a classic reCAPTCHA v3 site key — if switching to v3, change `ReCaptchaEnterpriseProvider` back to `ReCaptchaV3Provider` in `web/public/ai.js` and bump `web/public/sw.js` to `app-47`).
2. Confirm `web/firestore.rules` has been published to Firebase so shared splits use the 1-read `linked(owner)` optimization.
