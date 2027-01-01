#!/usr/bin/env bash
# The checks that need no browser: every file parses, no two files use the same name, and the arithmetic holds.
set -euo pipefail
cd "$(dirname "$0")"
# A key or a real script address must never be published. The made-up ones in the tests are short.
KEYS="$(cd .. && git grep -lIE 'AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|macros/s/[0-9A-Za-z_-]{30,}|gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,}|(ntn|secret)_[0-9A-Za-z]{30,}|sk-ant-[0-9A-Za-z_-]{20,}' || [ $? -eq 1 ])"
[ -z "$KEYS" ] || { echo "A key or a script address is in: $KEYS"; exit 1; }
for f in ../web/public/*.js; do node --check "$f"; done
TWICE="$(cd ../web/public && grep -ohE "^(const|let|function|async function) +[A-Za-z0-9_]+" *.js | awk '{print $NF}' | sort | uniq -d)"
[ -z "$TWICE" ] || { echo "Used twice: $TWICE"; exit 1; }
node -e '
const fs = require("fs"), path = require("path"), pub = path.resolve("../web/public");
const sw = fs.readFileSync(path.join(pub, "sw.js"), "utf8"), html = fs.readFileSync(path.join(pub, "index.html"), "utf8");
if (!/const NAME = \x27app-\d+\x27/.test(sw)) { console.error("sw.js missing app-N NAME"); process.exit(1); }
const m = sw.match(/FILES = \[([^\]]+)\]/); if (!m) { console.error("sw.js missing FILES"); process.exit(1); }
const files = [...m[1].matchAll(/\x27([^\x27]+)\x27/g)].map((x) => x[1]), set = new Set(files);
const missingOnDisk = files.filter((u) => u !== "/" && !fs.existsSync(path.join(pub, u.slice(1))));
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)"/g)].map((x) => x[1]);
const missingInSw = scripts.filter((u) => !set.has(u));
if (missingOnDisk.length || missingInSw.length) {
  if (missingOnDisk.length) console.error("In sw.js FILES but missing on disk:", missingOnDisk);
  if (missingInSw.length) console.error("In index.html but missing from sw.js FILES:", missingInSw);
  process.exit(1);
}
'
for t in *.test.js; do case "$t" in fb*|ui*|shots*|newer*) continue;; esac; echo "$t"; node "$t" Asia/Manila; done
