#!/usr/bin/env bash
# The browser tests, against Firebase's emulators. T="fb37 newer" picks some, J is how many run side by side.
# WITH="command" runs that instead of the tests, with the emulators on.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
FB="${FB:-npx -y firebase-tools@16.0.1}"
# web/firebase.json is what goes live, so the emulators get their own copy with their ports in it.
EMU="$(mktemp -d)"; trap 'rm -rf "$EMU"' EXIT
cp "$DIR/../web/firestore.rules" "$DIR/../web/firestore.indexes.json" "$EMU/"
node -e '
const c = JSON.parse(require("fs").readFileSync(process.argv[1])); delete c.hosting;
c.emulators = { auth: { port: 9099 }, firestore: { port: 8080 }, ui: { enabled: false }, singleProjectMode: false };
require("fs").writeFileSync(process.argv[2], JSON.stringify(c));' "$DIR/../web/firebase.json" "$EMU/firebase.json"
cd "$EMU"
NO_PROXY=localhost,127.0.0.1 timeout "${TIMEOUT:-900}" $FB emulators:exec --only auth,firestore --project demo-life "${WITH:-bash \"$DIR/all.sh\"}" 2>&1 | grep --line-buffered "${SHOW:-==}"
