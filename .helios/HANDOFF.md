# Repo Session Handoff — Orbit

- **Date**: 2027-01-01
- **Outgoing Agent**: Claude Code
- **Session Goal**: Pick up the December 30 handoff, get the full test suite running, and check and improve Markdown, Bucket, Look back, the spending comparison and Ask Orbit.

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
- In `MarkdownEditor`, the letters of the line being edited must match the text box exactly (`sourceLine`), or the cursor drifts. `tests/fb38.test.js` checks this.
- Spending levels can be `null` (too little to go by). Callers must handle that.

## Open Questions / Blockers
- Not checked on a real iPhone or iPad: the formatted text lines up with the cursor there through a measurement in `alignMarkdown`.
- `tests/ui.test.js` and `tests/shots.test.js` are for the first version's storage and aren't part of `tests/run.sh`.
- `web/firestore.rules` changed on December 30 and has to be published by hand.

## Exact Next Step for Incoming Agent
1. Ask whether Markdown lines up with the cursor on the iPhone.
2. Collected ideas wait for the owner to say "update".
