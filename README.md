<div align="center">

<img src="assets/icon-on.png" width="140" alt="Mech Click mascot, a smiling keycap">

# Mech Click

Mechanical keyboard sounds for Windows and macOS, with a keycap mascot that lives in your dock or taskbar.

**[Download the latest version](https://github.com/siddreddy07/mech-click/releases/latest)**

</div>

## Screenshots

| Pick a switch | Shape the sound | Sound off |
| :---: | :---: | :---: |
| <img src="docs/switches.png" width="260" alt="Settings window with 13 switches grouped as linear, tactile and clicky"> | <img src="docs/sound.png" width="260" alt="Volume, pitch, tone and room echo sliders above the effect toggles"> | <img src="docs/sleeping.png" width="260" alt="Settings window with the keycap asleep while sound is off"> |

## Meet the keycap

| Awake | Typing | Asleep |
| :---: | :---: | :---: |
| <img src="assets/icon-on.png" width="96" alt="Smiling keycap"> | <img src="assets/icon-press.png" width="96" alt="Squishing keycap"> | <img src="assets/icon-off.png" width="96" alt="Sleeping keycap"> |
| Sound is on | The Mac dock icon dips as you type | Sound is off |

## Install

Download the newest version from [Releases](https://github.com/siddreddy07/mech-click/releases/latest).

### Windows 10 / 11

Run `MechClick-Setup-<version>.exe`. No administrator rights are needed.

The app is not code-signed. If SmartScreen appears, choose **More info → Run anyway**.
Smart App Control on Windows 11 may block unsigned apps entirely.

### macOS

1. Open `MechClick-<version>-arm64.dmg` (Apple silicon) or `…-x64.dmg` (Intel) and drag Mech Click to Applications.
2. The app is not signed, so run this once in Terminal, then open the app:

   ```sh
   xattr -cr "/Applications/Mech Click.app" && codesign --force --deep --sign - "/Applications/Mech Click.app"
   ```
3. Allow Mech Click under **Privacy & Security → Accessibility**. It needs this to hear keys in other apps.
   After installing a new version, remove the old entry from that list and add it again.

## Use

| Where | What you get |
| --- | --- |
| Dock icon (Mac) / taskbar icon (Windows) | Click to open settings |
| Right-click the Mac dock icon | Sound on/off, mouse clicks, switch, volume, pitch |
| Right-click the Windows taskbar icon | Sound on/off, next switch, settings |
| Menu bar (Mac) / tray icon near the clock (Windows) | Sound on/off, mouse clicks, switch, volume, pitch, quit |
| `⌃⌥⌘K` (Mac) / `Ctrl+Alt+Shift+K` (Windows) | Sound on/off from any app |

Sounds: recordings of 13 real switches, with their own sounds for Space, Enter, Backspace and the keyboard rows.

| Linear | Tactile | Clicky |
| --- | --- | --- |
| NK Cream, Black Ink, Red Ink, Tealios, Alpaca, MX Black | Holy Panda, Topre, MX Brown | MX Blue, Box Navy, Buckling Spring, Blue Alps |

Settings: volume, pitch, tone, room echo, spatial audio, key release, humanise,
held-key repeat, mouse clicks (off by default) and start at login.

Closing the window keeps the app running. Use **Quit** in the tray menu to stop it.

The keycap is awake when sound is on and asleep when it is off.

## Updates

| System | What happens |
| --- | --- |
| Windows | A small **Update** notice appears. Nothing downloads until you choose it; then it downloads, installs and reopens. |
| macOS | A small notice appears. **Download** opens the newest release page; install it as above. |

Choosing to update looks up the newest release at that moment, so a version that was shown earlier
and has since been replaced is never installed. Nothing is installed when you quit.

The app checks once a day, when there is a network connection: at start, when the connection returns,
when the computer wakes or is unlocked, or just after midnight if it stays on. After one successful
check it waits until the next day. **Check for updates** is in the tray menu and settings.

### Releasing a change

```sh
git add -A
git commit -m "Describe the change"
git push
```

GitHub builds both apps and publishes them as a release, which takes several minutes.
The last part of the version number increases by itself; edit `version` in `package.json`
to raise the first two. Changes to `.md` files alone do not create a release.

### Withdrawing a flawed release

On GitHub, open the release, choose **Edit**, tick **Set as a pre-release** and save (or delete it).
Apps stop offering it. Copies that already installed it are not downgraded, so push a fix as well.

## Build

```sh
npm install
npm start          # run from source
npm test           # decode every recording, check the window and keyboard hook
npm run dist:win   # Windows installer in dist/ (run on Windows)
npm run dist:mac   # Mac .dmg files in dist/ (must run on a Mac)
npm run dist:mac-zip  # unsigned Mac .zip apps in dist/ (works on Windows, needs Python)
```

If `npm run icons` is run again, the icons are redrawn from `scripts/make-icons.js`.

## Sound credits

Switch recordings are from [kbsim](https://github.com/tplai/kbsim) by Thomas Lai, MIT license
(`assets/switches/LICENSE.txt`). Switch names belong to their makers.

Mouse clicks are trimmed from Darklanlan's CC0 recordings on Wikimedia Commons
([left](https://commons.wikimedia.org/wiki/File:Computer_mouse_single_click.ogg),
[right](https://commons.wikimedia.org/wiki/File:Computer_mouse_right_click.ogg)).

## Privacy

The app reads which key moved to pick a sound and its left/right position.
Nothing you type is saved, logged or sent anywhere.
