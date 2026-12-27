#!/usr/bin/env bash
# The checks that need no browser: every file parses, no two files use the same name, and the arithmetic holds.
set -euo pipefail
cd "$(dirname "$0")"
for f in ../web/public/*.js; do node --check "$f"; done
TWICE="$(cd ../web/public && grep -ohE "^(const|let|function|async function) +[A-Za-z0-9_]+" *.js | awk '{print $NF}' | sort | uniq -d)"
[ -z "$TWICE" ] || { echo "Used twice: $TWICE"; exit 1; }
for t in *.test.js; do case "$t" in fb*|ui*|shots*|newer*) continue;; esac; echo "$t"; node "$t" Asia/Manila; done
