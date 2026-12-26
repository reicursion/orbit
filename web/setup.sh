#!/usr/bin/env bash
# Puts the app online in your own free Firebase project. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
P="${1:-${GOOGLE_CLOUD_PROJECT:-${DEVSHELL_PROJECT_ID:-}}}"
if [ -z "$P" ]; then read -rp "Type your Firebase project ID, then press Enter: " P; fi
WANT="${2:-hello-orbit}"
echo "Setting up Orbit in project: $P"
FB=firebase
V="$(firebase --version 2>/dev/null || echo 0.0.0)"
if [ "$(printf '%s\n' 15.6.0 "$V" | sort -V | head -1)" != "15.6.0" ]; then echo "Getting a newer Firebase tool, this can take a minute..."; FB="npx -y firebase-tools@16.0.1"; fi
if ! $FB deploy --project "$P" --only auth,firestore,hosting; then
  echo; echo "That stopped before finishing. Copy the last lines above and send them to Claude."; exit 1
fi
OLD="https://$P.web.app"
echo; echo "Orbit is updated at: $OLD"

# The second address, with only words in it. If anything here fails, the first address still works.
fail() { echo; echo "$1"; echo "Orbit still works at: $OLD"; exit 0; }
# The names this project already has, besides the first one.
SITES="$($FB hosting:sites:list --project "$P" --json 2>/dev/null | node -e '
let t="";process.stdin.on("data",(d)=>t+=d).on("end",()=>{try{const r=JSON.parse(t.slice(t.indexOf("{")));if(r.status!=="success")throw 0;r.result.sites.map((s)=>s.name.split("/").pop()).filter((n)=>n!==process.argv[1]).forEach((n)=>console.log(n))}catch{console.log("?")}})' "$P")" || SITES="?"
[ "$SITES" = "?" ] && fail "Couldn't check your web addresses this time. Run the same command again later to get the new one."
if grep -qxF "$WANT" <<<"$SITES"; then NAME="$WANT"; elif [ -n "$SITES" ] && [ -z "${2:-}" ]; then NAME="$(head -1 <<<"$SITES")"; else
  NAME=""
  while [ -z "$NAME" ]; do
    echo; echo "Creating https://$WANT.web.app ..."
    if [[ ! "$WANT" =~ ^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$ ]]; then echo "Use 3 to 30 small letters, numbers and dashes."
    elif SAID="$($FB hosting:sites:create "$WANT" --project "$P" --non-interactive 2>&1 </dev/null)"; then NAME="$WANT"; break
    else echo "$SAID" | grep -i error | head -3 || true; echo "That name didn't work. Someone else may already have it."; fi
    read -rp "Type another name, like in-my-orbit, or press Enter to skip: " WANT || WANT=""
    [ -z "$WANT" ] && fail "Skipped the new address. Run the same command again when you want it."
  done
fi
# The new address may not have Firebase's own setup file, so a copy goes beside the app. It holds no secrets.
curl -fsS "$OLD/__/firebase/init.json" -o public/config.json && node -e 'if(!JSON.parse(require("fs").readFileSync("public/config.json","utf8")).apiKey)process.exit(1)' || fail "Couldn't read the setup file for the new address. Run the same command again."
node -e 'const fs=require("fs"),c=JSON.parse(fs.readFileSync("firebase.json","utf8"));fs.writeFileSync("firebase-name.json",JSON.stringify({hosting:{site:process.argv[1],...c.hosting}}))' "$NAME"
$FB deploy --project "$P" --only hosting --config firebase-name.json || fail "The new address isn't ready yet. Copy the last lines above and send them to Claude."
echo; echo "Done. Your new address: https://$NAME.web.app"; echo "The old one keeps working too: $OLD"
