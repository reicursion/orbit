#!/usr/bin/env bash
# Run by GitHub on every change to the web app. Updates both web addresses and nothing else: the database and its rules are left to setup.sh.
set -euo pipefail
cd "$(dirname "$0")"
P="$1"; FB="${FB:-npx -y firebase-tools@16.0.1}"; OLD="https://$P.web.app"
$FB deploy --project "$P" --only hosting --non-interactive
# The other address, if there is one: hello-orbit when it's there, otherwise the first.
NAME="$($FB hosting:sites:list --project "$P" --json --non-interactive | node -e '
let t="";process.stdin.on("data",(d)=>t+=d).on("end",()=>{const r=JSON.parse(t.slice(t.indexOf("{")));if(r.status!=="success"){console.error("Could not list the web addresses");process.exit(1)}
const l=r.result.sites.map((s)=>s.name.split("/").pop()).filter((n)=>n!==process.argv[1]);console.log(l.includes("hello-orbit")?"hello-orbit":l[0]||"")})' "$P")"
if [ -n "$NAME" ]; then
  # Same as setup.sh: Firebase's public setup file goes beside the app. It holds no secrets.
  curl -fsS "$OLD/__/firebase/init.json" -o public/config.json
  node -e 'if(!JSON.parse(require("fs").readFileSync("public/config.json","utf8")).apiKey)process.exit(1);const fs=require("fs"),c=JSON.parse(fs.readFileSync("firebase.json","utf8"));fs.writeFileSync("firebase-name.json",JSON.stringify({hosting:{site:process.argv[1],...c.hosting}}))' "$NAME"
  $FB deploy --project "$P" --only hosting --config firebase-name.json --non-interactive
fi
# Is the new version really the one being served?
WANT="$(grep -o 'app-[0-9]*' public/sw.js | head -1)"
for S in $P $NAME; do
  for TRY in 1 2 3 4 5 6; do
    GOT="$(curl -fsS "https://$S.web.app/sw.js?$RANDOM" | grep -o 'app-[0-9]*' | head -1 || true)"
    [ "$GOT" = "$WANT" ] && break; sleep "${PAUSE:-10}"
  done
  [ "$GOT" = "$WANT" ] || { echo "https://$S.web.app serves $GOT, expected $WANT"; exit 1; }
  echo "https://$S.web.app is on $GOT"
done
