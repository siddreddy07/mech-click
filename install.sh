#!/bin/bash
# Installs or updates Mech Click on a Mac.
#
#   curl -fsSL https://raw.githubusercontent.com/siddreddy07/mech-click/main/install.sh | bash
#
# Mech Click is not notarised by Apple (that needs a paid developer account). A browser marks
# downloads so that macOS blocks such apps; this script downloads with curl, which does not,
# so you are trusting this project instead of Apple's check. The download is compared with
# the checksum published with the release, and the app's signature must be intact.
#
# Mech Click also runs this script itself when you choose Update.
set -euo pipefail

REPO="siddreddy07/mech-click"
NAME="Mech Click"
APP="$NAME.app"

dmg="" sha256="" version="" dest="" wait_pid="" open_after=1
work="" mount="" staging="" backup="" updating=0 done_ok=0

say() { printf '%s\n' "$*"; }
die() { printf 'Mech Click install failed: %s\n' "$*" >&2; exit 1; }

cleanup() {
  [ -n "$mount" ] && hdiutil detach "$mount" -quiet -force >/dev/null 2>&1 || true
  # Put the previous copy back if the swap stopped half way.
  if [ -n "$backup" ] && [ -d "$backup" ]; then
    if [ -d "$dest/$APP" ]; then rm -rf "$backup"; else mv "$backup" "$dest/$APP"; fi
  fi
  [ -n "$staging" ] && rm -rf "$staging"
  [ -n "$work" ] && rm -rf "$work"
  # An update that fails must not leave you without a running app.
  if [ "$done_ok" -ne 1 ] && [ -n "$wait_pid" ] && [ -d "$dest/$APP" ]; then
    osascript -e 'display notification "The old version is still installed. Please try again." with title "Mech Click could not update"' >/dev/null 2>&1 || true
    [ "$open_after" -eq 1 ] && open "$dest/$APP" || true
  fi
}

fetch() { curl -fL --proto '=https' --tlsv1.2 --retry 3 "$@"; }

main() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --dmg) dmg="$2"; shift 2 ;;
      --sha256) sha256="$2"; shift 2 ;;
      --version) version="${2#v}"; shift 2 ;;
      --dest) dest="$2"; shift 2 ;;
      --wait-pid) wait_pid="$2"; shift 2 ;;
      --no-open) open_after=0; shift ;;
      *) die "unknown option $1" ;;
    esac
  done
  [ "$(uname -s)" = "Darwin" ] || die "this installer is for macOS."

  if [ -z "$dest" ]; then
    if [ -d "$HOME/Applications/$APP" ] && [ ! -d "/Applications/$APP" ]; then dest="$HOME/Applications"
    elif [ -w /Applications ]; then dest="/Applications"
    elif [ -d "/Applications/$APP" ]; then die "/Applications is not writable. Ask an administrator to run this."
    else dest="$HOME/Applications"
    fi
  fi

  trap cleanup EXIT

  # The app asks for an update and then quits; wait until it has.
  if [ -n "$wait_pid" ]; then
    for _ in $(seq 1 100); do kill -0 "$wait_pid" 2>/dev/null || break; sleep 0.2; done
    kill -0 "$wait_pid" 2>/dev/null && die "Mech Click did not quit."
  fi

  mkdir -p "$dest"
  work="$(mktemp -d "${TMPDIR:-/tmp}/mech-click.XXXXXX")"

  if [ -z "$dmg" ]; then
    local arch="x64" base file
    [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ] && arch="arm64"
    if [ -z "$version" ]; then
      version="$(fetch -sSI -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest")"
      version="${version##*/v}"
    fi
    case "$version" in ''|*[!0-9.]*) die "could not find the newest version." ;; esac
    file="MechClick-$version-$arch.dmg"
    base="https://github.com/$REPO/releases/download/v$version"
    sha256="$(fetch -sS "$base/SHA256SUMS" | awk -v f="$file" '$2 == f { print $1 }')"
    [ -n "$sha256" ] || die "version $version publishes no checksum for $file."
    say "Downloading Mech Click $version ($arch)..."
    dmg="$work/$file"
    fetch --progress-bar -o "$dmg" "$base/$file"
  fi

  [ -f "$dmg" ] || die "the disk image is missing."
  [ -n "$sha256" ] || die "a checksum is required."
  [ "$(shasum -a 256 "$dmg" | cut -d ' ' -f 1)" = "$sha256" ] || die "the download does not match its checksum."

  say "Installing into $dest..."
  mkdir "$work/mount"
  hdiutil attach "$dmg" -nobrowse -readonly -quiet -mountpoint "$work/mount" || die "could not open the disk image."
  mount="$work/mount"
  [ -d "$mount/$APP" ] || die "the disk image does not contain $APP."

  # Copy next to the old app first, so the swap itself is instant.
  staging="$dest/.$NAME.new.$$"
  ditto "$mount/$APP" "$staging"
  xattr -dr com.apple.quarantine "$staging" 2>/dev/null || true
  codesign --verify --deep --strict "$staging" || die "the app's signature is broken."

  # A copy that is still running would keep the old version alive.
  if [ "$open_after" -eq 1 ] && pgrep -x "$NAME" >/dev/null 2>&1; then
    pkill -TERM -x "$NAME" || true
    for _ in $(seq 1 50); do pgrep -x "$NAME" >/dev/null 2>&1 || break; sleep 0.2; done
  fi

  if [ -d "$dest/$APP" ]; then
    updating=1
    backup="$dest/.$NAME.old.$$"
    mv "$dest/$APP" "$backup"
  fi
  mv "$staging" "$dest/$APP"
  staging=""
  done_ok=1

  say "Mech Click is installed."
  if [ "$open_after" -eq 1 ]; then
    if [ "$updating" -eq 1 ]; then open "$dest/$APP" --args --updated; else open "$dest/$APP"; fi
    say "If it asks, allow it under System Settings > Privacy & Security > Accessibility."
  fi
}

# Everything runs from here, so a half-downloaded script does nothing.
main "$@"
