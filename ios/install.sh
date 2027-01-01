#!/bin/bash
# Builds Orbit on this Mac and puts it on the iPhone or iPad that's plugged in. Run it again to renew it; nothing in Orbit is lost.
main() {
  cd "$(dirname "$0")" || exit 1
  say() { printf '\n%s\n' "$*"; }
  stop() { say "$*"; exit 1; }
  LOG="$HOME/Library/Logs/orbit-install.log"; : > "$LOG"
  HOST="${1:-hello-orbit.web.app}"; HOST="${HOST#https://}"; HOST="${HOST%%/*}"
  TMP="$(mktemp -d)" || exit 1; trap 'rm -rf "$TMP"' EXIT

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

  # The devices that are plugged in, one per line: devicectl's id, the device's own id, its name.
  xcrun devicectl list devices --json-output "$TMP/devices.json" >>"$LOG" 2>&1
  IDS="$(/usr/bin/osascript -l JavaScript - "$TMP/devices.json" <<'JS'
function run(a) {
  const t = $.NSString.stringWithContentsOfFileEncodingError(a[0], 4, null).js, l = (JSON.parse(t).result || {}).devices || [];
  return l.filter((d) => ((d.hardwareProperties || {}).platform === 'iOS' || /iPhone|iPad/.test((d.hardwareProperties || {}).deviceType || '')) && (d.connectionProperties || {}).tunnelState !== 'unavailable').map((d) => [d.identifier, d.hardwareProperties.udid, d.deviceProperties.name].join('\t')).join('\n');
}
JS
)"
  # Xcode's newer tool doesn't list devices older than iOS 17. The one kept next to this folder does.
  TOOL="$(cd .. && pwd)/tools/venv/bin/pymobiledevice3"
  if [ -x "$TOOL" ] && "$TOOL" usbmux list > "$TMP/usb.json" 2>>"$LOG"; then
    MORE="$("$(dirname "$TOOL")/python3" - "$TMP/usb.json" "$IDS" 2>>"$LOG" <<'PY'
import json, sys
seen, text = sys.argv[2], open(sys.argv[1]).read()
for d in json.loads(text[text.index('['):text.rindex(']') + 1]):
    i = d.get('UniqueDeviceID') or d.get('Identifier')
    if i and i not in seen and int(str(d.get('ProductVersion') or 99).split('.')[0]) < 17:
        seen += i; print(i, i, d.get('DeviceName') or 'iPhone', sep='\t')
PY
)"
    [ -z "$MORE" ] || IDS="${IDS:+$IDS
}$MORE"
  fi
  [ -n "$IDS" ] || stop "No iPhone or iPad was found. Plug it in, unlock it, tap Trust, then run this again."

  # A signing lasts 7 days. One with less than 6 days left is set aside, so Xcode makes a new one.
  OUT="$HOME/Library/Caches/orbit-build"; OLD="$OUT/old-profiles"; APPID="$TEAM.app.hello-orbit.$TEAM"
  field() { /usr/libexec/PlistBuddy -c "Print :$2" "$1" 2>/dev/null; }
  ends() { date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$(plutil -extract ExpirationDate raw "$1")" +%s; }
  : > "$TMP/moved"
  for P in "$HOME/Library/MobileDevice/Provisioning Profiles"/*.mobileprovision "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision; do
    [ -f "$P" ] && security cms -D -i "$P" > "$TMP/one.plist" 2>/dev/null || continue
    case "$(field "$TMP/one.plist" Entitlements:application-identifier)" in "$APPID"|"$APPID.widgets") ;; *) continue;; esac
    [ $(( $(ends "$TMP/one.plist") - $(date +%s) )) -lt $((6 * 86400)) ] || continue
    mkdir -p "$OLD" && mv "$P" "$OLD/" && printf '%s\n' "$P" >> "$TMP/moved"
  done
  putback() { while IFS= read -r P; do [ -e "$P" ] || cp "$OLD/$(basename "$P")" "$P"; done < "$TMP/moved"; }

  say "Building Orbit for $HOST. The first time takes a few minutes..."
  if ! xcodebuild -project Orbit.xcodeproj -scheme Orbit -configuration Release -destination 'generic/platform=iOS' -derivedDataPath "$OUT" \
      -allowProvisioningUpdates -allowProvisioningDeviceRegistration DEVELOPMENT_TEAM="$TEAM" ORBIT_HOST="$HOST" build >>"$LOG" 2>&1; then
    putback
    grep -E 'error:|is not installed' "$LOG" | sort -u | head -12
    grep -q 'is not installed' "$LOG" && stop "Xcode is missing its iOS part. In Xcode choose Settings > Platforms (or Components), get iOS, then run this again."
    grep -q 'no devices' "$LOG" && stop "Apple needs to see your iPhone first. Plug it in, unlock it and tap Trust, then run this again."
    stop "The build stopped. Copy the lines above and send them to Claude."
  fi
  APP="$OUT/Build/Products/Release-iphoneos/Orbit.app"
  if codesign -d --entitlements - "$APP" 2>/dev/null | grep -aq healthkit; then echo "Apple Health is allowed in this build."; else echo "Apple Health is NOT in this build. Tell Claude."; fi
  codesign -d --entitlements - "$APP/PlugIns/OrbitWidgets.appex" 2>/dev/null | grep -aq application-groups || echo "The widgets can't reach Orbit in this build. Tell Claude."
  security cms -D -i "$APP/embedded.mobileprovision" > "$TMP/app.plist" 2>>"$LOG" || stop "Couldn't read the app's signing. Send Claude this line."

  # Xcode can't always install by itself, on a much newer or much older device. That tool can.
  BAD=0
  while IFS=$'\t' read -r ID UDID NAME; do
    say "Putting Orbit on $NAME..."
    if ! field "$TMP/app.plist" ProvisionedDevices | grep -qF "$UDID"; then
      BAD=1; echo "$NAME isn't on your Apple team's list yet. Open Orbit.xcodeproj in Xcode, choose $NAME at the top of the window, open Signing & Capabilities and wait a minute. Then run this again."; continue
    fi
    if xcrun devicectl device install app --device "$ID" --timeout 120 "$APP" </dev/null >>"$LOG" 2>&1; then echo "Done."; continue; fi
    if [ ! -x "$TOOL" ]; then BAD=1; tail -6 "$LOG"; continue; fi
    echo "Xcode couldn't do it, so trying the other way..."
    if [ ! -f "$TMP/Orbit.ipa" ]; then
      mkdir -p "$TMP/Payload" && ditto "$APP" "$TMP/Payload/Orbit.app" && (cd "$TMP" && zip -qry Orbit.ipa Payload) || stop "Couldn't pack the app. Send Claude this line."
    fi
    if "$TOOL" apps install --developer --udid "$UDID" "$TMP/Orbit.ipa" </dev/null >>"$LOG" 2>&1; then echo "Done."; else BAD=1; tail -6 "$LOG"; fi
  done <<< "$IDS"
  [ "$BAD" = 0 ] || stop "Not every device got Orbit. If it mentions Developer Mode, turn it on under Settings > Privacy & Security on the device. Otherwise send Claude the lines above."
  say "Orbit is on your device. It works until $(date -r "$(ends "$TMP/app.plist")" '+%A %-d %B %Y, %H:%M'). Run this again before then to renew it."
}
main "$@"
