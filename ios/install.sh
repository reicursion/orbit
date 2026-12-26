#!/bin/bash
# Builds Orbit on this Mac and puts it on the iPhone or iPad that's plugged in. Run it again to renew it; nothing in Orbit is lost.
main() {
  cd "$(dirname "$0")" || exit 1
  say() { printf '\n%s\n' "$*"; }
  stop() { say "$*"; exit 1; }
  LOG="$HOME/Library/Logs/orbit-install.log"; : > "$LOG"
  HOST="${1:-hello-orbit.web.app}"; HOST="${HOST#https://}"; HOST="${HOST%%/*}"

  XC="$(xcode-select -p 2>/dev/null)"
  case "$XC" in *.app/*) ;; *) XC="$(mdfind "kMDItemCFBundleIdentifier == 'com.apple.dt.Xcode'" | head -1)/Contents/Developer";; esac
  [ -x "$XC/usr/bin/xcodebuild" ] || stop "Couldn't find Xcode. Open Xcode once, then run this again."
  export DEVELOPER_DIR="$XC"
  VER="$(xcodebuild -version 2>>"$LOG" | head -1)"
  [ -n "$VER" ] || stop "Xcode isn't ready yet. Open Xcode, accept what it asks, then run this again."
  say "Using $VER on macOS $(sw_vers -productVersion)"
  xcrun --find devicectl >/dev/null 2>&1 || stop "This needs Xcode 15 or newer. Send Claude the line above."

  # The free team that Xcode makes for your Apple Account.
  TEAMS="$(defaults export com.apple.dt.Xcode - 2>/dev/null | /usr/bin/grep -A1 '<key>teamID</key>' | sed -n 's/.*<string>\([A-Z0-9]\{10\}\)<\/string>.*/\1/p' | sort -u)"
  TEAM="${ORBIT_TEAM:-$(echo "$TEAMS" | head -1)}"
  [ -n "$TEAM" ] || stop "Xcode has no Apple Account yet. In Xcode choose Xcode > Settings > Accounts, press +, sign in, then run this again."
  [ -n "$ORBIT_TEAM" ] || [ "$(echo "$TEAMS" | wc -l)" -eq 1 ] || stop "Xcode has more than one team: $(echo $TEAMS). Send Claude this line."

  say "Building Orbit for $HOST. The first time takes a few minutes..."
  OUT="$HOME/Library/Caches/orbit-build"
  if ! xcodebuild -project Orbit.xcodeproj -scheme Orbit -configuration Release -destination 'generic/platform=iOS' -derivedDataPath "$OUT" \
      -allowProvisioningUpdates -allowProvisioningDeviceRegistration DEVELOPMENT_TEAM="$TEAM" ORBIT_HOST="$HOST" build >>"$LOG" 2>&1; then
    grep -E 'error:|is not installed' "$LOG" | sort -u | head -12
    grep -q 'is not installed' "$LOG" && stop "Xcode is missing its iOS part. In Xcode choose Settings > Platforms (or Components), get iOS, then run this again."
    grep -q 'no devices' "$LOG" && stop "Apple needs to see your iPhone first. Plug it in, unlock it and tap Trust, then run this again."
    stop "The build stopped. Copy the lines above and send them to Claude."
  fi
  APP="$OUT/Build/Products/Release-iphoneos/Orbit.app"
  if codesign -d --entitlements - "$APP" 2>/dev/null | grep -aq healthkit; then echo "Apple Health is allowed in this build."; else echo "Apple Health is NOT in this build. Tell Claude."; fi

  LIST="$(mktemp)"; xcrun devicectl list devices --json-output "$LIST" >>"$LOG" 2>&1
  IDS="$(/usr/bin/osascript -l JavaScript - "$LIST" <<'JS'
function run(a) {
  const t = $.NSString.stringWithContentsOfFileEncodingError(a[0], 4, null).js, l = (JSON.parse(t).result || {}).devices || [];
  return l.filter((d) => ((d.hardwareProperties || {}).platform === 'iOS' || /iPhone|iPad/.test((d.hardwareProperties || {}).deviceType || '')) && (d.connectionProperties || {}).tunnelState !== 'unavailable').map((d) => d.identifier + '\t' + d.deviceProperties.name).join('\n');
}
JS
)"
  rm -f "$LIST"
  [ -n "$IDS" ] || stop "Orbit is built, but no iPhone or iPad was found. Plug it in, unlock it, tap Trust, then run this again."
  BAD=0
  while IFS=$'\t' read -r ID NAME; do
    say "Putting Orbit on $NAME..."
    xcrun devicectl device install app --device "$ID" "$APP" </dev/null >>"$LOG" 2>&1 && echo "Done." || { BAD=1; tail -6 "$LOG"; }
  done <<< "$IDS"
  [ "$BAD" = 0 ] || stop "That didn't go on. If it mentions Developer Mode, turn it on under Settings > Privacy & Security on the device. Otherwise send Claude the lines above."
  say "Orbit is on your device. It works for 7 days, then run this again."
}
main "$@"
