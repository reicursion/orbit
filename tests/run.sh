#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$DIR/../web" && pwd)"
FB="${FB:-npx -y firebase-tools@16.0.1}"
cd "$WEB"
NO_PROXY=localhost,127.0.0.1 timeout "${TIMEOUT:-280}" $FB emulators:exec --only auth,firestore --project demo-life "bash \"$DIR/all.sh\"" 2>&1 | grep "=="
