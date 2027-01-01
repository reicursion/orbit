# Repo Session Handoff — Orbit

- **Date**: 2027-01-01
- **Outgoing Agent**: Claude Code
- **Session Goal**: Save where Orbit stands after app-65, what is being worked on right now, and what waits for the owner.

## Current State
- `main` is at `app-65` (update 40, PR #24) and its deploy succeeded. This handoff changes no app code.

## In Progress Elsewhere: Don't Change These
Another Claude thread is making both native apps and websites work on a 2016 iPhone SE with iOS 15. Both pull requests are open drafts, last checked 2027-01-01 19:20 UTC.
- **Orbit PR #25**, branch `claude/old-iphone`, takes **`app-66`**. It touches `.github/workflows/test-ios.yml`, `README.md`, `ios/Orbit.xcodeproj/project.pbxproj`, `ios/install.sh`, `Actions.swift`, `Health.swift`, `OrbitApp.swift`, `OrbitPage.swift` and `Shared.swift` in `ios/Orbit/`, `tests/old-phone.js`, `tests/serve.js`, and `boot.js`, `catch.js`, `index.html`, `old.js`, `small.css` and `sw.js` in `web/public/`.
- **Comet PR #32** is the same work in `reicursion/comet`, branch `claude/project-thread-85oty4`.
- Its pull request says the quick checks, all 40 browser suites and the app's own test pass. The `old-iphone` run, which opens the app on a practice SE with iOS 15.5, was still going.
- Left for that thread: finish that run, merge (which puts the website part live), then install on the real phone. Installing needs the owner's Mac on with the Claude app open, and the phone on its cable.

## Completed (app-65)
- **SPayLater** as a way to pay, over 1 or 3 months (`later.js`, `tests/later.test.js`, `tests/fb39.test.js`). A purchase carries `sp`; without it, it counts as 1 month. Items typed in from a bill are in the `later` collection, and the bill's own marks are `bills` documents named `sp-<due date>`.
- **Bills** replaces the Atome view in Money. A saved hidden view called `Atome` is read as Bills.
- **Day** has one line that fills in the purchase form (`S.buy`; `S.form` is gone). **Month** shows each category beside the month before.
- **Comet's study plan** in Your day and in Study, read only (`planToday`, `StudyPlan` in `decks.js`, feature key `studyplan`, `noplan` in the main preferences hides it in Your day). It reads `cometPrefs/main` `plan.days`, which is refreshed only when Comet is opened, so pick by date and expect it to be old sometimes.

## Completed (app-64)
- **Update bar and version number.** `Newer`, `midway`, `updateNow`, `checkNewer` and `VersionLine` in `app.js`. `sw.js` answers the message `version` with its name. The quiet automatic switch stays.
- Comet decks link to `#go/<deck id>`, which starts a round. `tests/quick.sh` fails when a key or a real script address is committed, and `.env*` is ignored.
- Never call `draw()` straight from a capturing `input` listener: it redraws before the box has saved the letter, which is then lost. Use `setTimeout`.

## Completed (app-63)
- **Tests run again, on any machine.** `tests/kit` was a symlink, which a Windows checkout turns into a text file, so the "missing" fixtures were `web/public` all along. Tests now read `../web/public` directly. `tests/mock.js` is restored. `tests/run.sh` gives the emulators their own config with ports, because `web/firebase.json` has none and sign-in failed in every suite.
- **Markdown**: the box turns `- ` into `•`, which the parser didn't know, so checkboxes never worked when typed. Also fixed: `snake_case` and `2*3*4` turning italic, line breaks lost, lists squeezed into a narrow column in saved notes. New: the line being edited is styled with its signs faint, a row of formatting buttons, lists that carry on with Enter, and checkboxes you can tick in a saved Bucket note.
- **Spending**: Early signs on Today no longer got the spending sign; it does again. The sign now needs three days that cost at least twice the usual three days. The comparison waits for a week of purchases, and uses buying days when most days are zero.
- **Ask Orbit** no longer covers the Catch it box on phones. Look back and Bucket use both halves of a laptop.
- A line under **Analyze with Gemini** says what Google's free plan does with what is sent.

## Key Decisions Made
- Collect change requests and build only when the owner says "update". Then build the whole list in one pull request, with `README.md` and a new `app-N`.
- A purchase counts as spending once, in full, on the day it was bought. Later payments show only in Bills and Plan, and typed-in bill items never count as spending.
- SPayLater bills are typed in by hand. The owner doesn't want Gemini to read screenshots for this.
- The iPhone app loads the live website and uses its functions by name (`ios/Orbit/bridge.js`). Run `ios/tests/ios.test.js` before renaming any.
- In `MarkdownEditor`, the letters of the line being edited must match the text box exactly (`sourceLine`), or the cursor drifts. `tests/fb38.test.js` checks this.
- Spending levels can be `null` (too little to go by). Callers must handle that.

## Waiting for "update" (not built)
- **A "Period's over" button** on Today's Period card (`PeriodCard` in `period.js`, placed in `app.js`), which now always shows. Proposed: the button hides the card from Today until the next period is logged in Health or arrives from Apple Health. The owner was asked whether to build it now or wait for more requests, and hasn't answered.

## Open Questions / Blockers
- Not checked on a real iPhone or iPad: the formatted text lines up with the cursor there through a measurement in `alignMarkdown`.
- `tests/ui.test.js` and `tests/shots.test.js` are for the first version's storage and aren't part of `tests/run.sh`.
- `web/firestore.rules` changed on December 30 and has to be published by hand. Not confirmed as done.
- The iPhone app has no SPayLater reminder yet. It needs a change in `bridge.js` and a new install, and was offered but not asked for.
- `firebase-tools` 16.0.1 wants Java 25. With Java 21, run the browser suites with 14.27.0 (`FB=<its binary>`).

## Exact Next Step for Incoming Agent
1. Fetch `main` and look at PR #25 first. While it is open, leave its files alone. The next free cache name is `app-67`, or `app-66` if #25 was closed without merging.
2. Ask whether to build the "Period's over" button now. Build it only after a yes or "update".
3. Ask whether Markdown lines up with the cursor on the iPhone.
