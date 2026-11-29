<div align="center">

<img src="assets/icon-on.png" width="140" alt="Mech Click icon, a yellow letter M with a face">

# Mech Click

Mechanical keyboard sounds for Windows and macOS, with a little yellow M that lives in your dock or taskbar.

**[Try the switches on the website](https://mech-click.vercel.app)**
· [Download the latest version](https://github.com/siddreddy07/mech-click/releases/latest)
· [☕ Buy me a coffee](https://buymeacoffee.com/siddharthreddy)

</div>

## Screenshots

| Pick a switch | Shape the sound | Settings |
| :---: | :---: | :---: |
| <img src="docs/switches.png" width="260" alt="Switches tab with 13 switches grouped as linear, tactile and clicky"> | <img src="docs/sound.png" width="260" alt="Sound tab with volume, pitch, tone and room echo sliders and five effects"> | <img src="docs/settings.png" width="260" alt="Settings tab with auto-quiet, start at login and about"> |

| Updates | Release notes | Windows setup |
| :---: | :---: | :---: |
| <img src="docs/updates.png" width="260" alt="Updates tab showing the app is up to date, with a list of releases"> | <img src="docs/release-notes.png" width="260" alt="Release notes for a version, opened inside the app"> | <img src="docs/setup.png" width="260" alt="First page of the Windows setup with the yellow M"> |

## Meet the M

| Awake | Asleep |
| :---: | :---: |
| <img src="assets/icon-on.png" width="96" alt="The M, awake"> | <img src="assets/icon-off.png" width="96" alt="The M, asleep"> |
| Sound is on | Sound is off |

## Install

Download the newest version from [Releases](https://github.com/siddreddy07/mech-click/releases/latest).

### Windows 10 / 11

Run `MechClick-Setup-<version>.exe` and follow the short setup. No administrator rights are needed.

To remove it, use **Settings → Apps → Installed apps**. The uninstaller asks whether to remove your settings too.

The app is not code-signed. If SmartScreen appears, choose **More info → Run anyway**.
Smart App Control on Windows 11 may block unsigned apps entirely.

### macOS

Open **Terminal**, paste this line and press Return:

```sh
curl -fsSL https://raw.githubusercontent.com/siddreddy07/mech-click/main/install.sh | bash
```

It downloads the newest release for your Mac, checks it, puts it in Applications and opens it.
Then allow Mech Click under **Privacy & Security → Accessibility**. It needs this to hear keys in other apps.

Why Terminal? Mech Click is not notarised by Apple, which needs a paid developer account, so macOS
blocks copies downloaded in a browser. The command skips that check: you are trusting this project
instead of Apple. You can read [`install.sh`](install.sh) before running it.

<details>
<summary>Or install from the disk image</summary>

1. Open `MechClick-<version>-arm64.dmg` (Apple silicon) or `…-x64.dmg` (Intel) and drag Mech Click to Applications.
2. Open it once. macOS says it cannot verify the app; choose **Done**.
3. Open **System Settings → Privacy & Security**, scroll to Security and choose **Open Anyway**.
4. If macOS says the app is **damaged** instead, run this in Terminal and open it again:

   ```sh
   xattr -dr com.apple.quarantine "/Applications/Mech Click.app"
   ```
</details>

To remove it, open the **Settings** tab and choose **Uninstall…**.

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

The window has four tabs: **Switches**, **Sound** (volume, pitch, tone, room echo and effects,
including mouse clicks, off by default), **Settings** and **Updates**.

### Auto-quiet

Turn on **Auto-quiet** in the Settings tab (or the tray menu) and the key sounds stop while another
app plays sound, such as a video, music or a call, then come back a few seconds after it ends.
It is off by default. Short chimes and system sounds are ignored.

| System | How it knows |
| --- | --- |
| Windows | Another app is audibly playing on any speaker or headset. |
| macOS 14.2 or newer | Another app has audio output open, which can last a little after a video is paused. |
| Older macOS | Not available. |

It only learns whether something is playing; no audio is captured.

Closing the window keeps the app running. Use **Quit** in the tray menu to stop it.

The M is awake when sound is on and asleep when it is off.

## Updates

| System | What happens |
| --- | --- |
| Windows | **Update now** downloads, shows the installer's progress and reopens the app. |
| macOS | **Update now** downloads, checks and swaps the app, then reopens it. |

The **Updates** tab shows the check button, the result and the progress in one place, with a dot on the
tab when a newer version exists. **What's new** lists recent releases; choose one to read its notes.

Choosing to update looks up the newest release at that moment, so a version that was shown earlier
and has since been replaced is never installed. Nothing is installed when you quit.

The app checks once a day, when there is a network connection: at start, when the connection returns,
when the computer wakes or is unlocked, or just after midnight if it stays on. After one successful
check it waits until the next day. **Check for updates** is in the Updates tab and the tray menu.

### Releasing a change

```sh
git add -A
git commit -m "Describe the change"
git push
```

GitHub builds both apps and publishes them as a release, which takes several minutes.
The last part of the version number increases by itself; edit `version` in `package.json`
to raise the first two. Changes to `.md` files alone do not create a release.

The commit titles since the previous release, plus any `- ` lines in their descriptions, become
its notes. People read them inside the app, so write them for users. Commits marked `[skip ci]`
are left out.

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
npm run dist:mac-zip  # unsigned Mac .zip apps in dist/ (works on Windows, needs Python; no auto-quiet)
```

Auto-quiet uses a small helper in `native/`, built automatically by these commands with the C#
compiler included in Windows, or with Xcode's command line tools on a Mac.

`npm run icons` redraws the icons and installer pictures from `scripts/make-icons.js`.

## Website

The site at [mech-click.vercel.app](https://mech-click.vercel.app), in [`website/`](website), lets people try
the switches in a browser. Changes to it do not create a release.

## Support

Mech Click is free and open source. If you enjoy the clicks, you can
[buy me a coffee](https://buymeacoffee.com/siddharthreddy). The same button is in the app's Updates tab.

## License

[MIT](LICENSE) © 2026 N Siddharth Reddy. You are free to use, change and share the code, keeping
the copyright and license notice. The sound recordings keep their own licenses, listed below.

## Sound credits

Switch recordings are from [kbsim](https://github.com/tplai/kbsim) by Thomas Lai, MIT license
(`assets/switches/LICENSE.txt`). Switch names belong to their makers.

Mouse clicks are trimmed from Darklanlan's CC0 recordings on Wikimedia Commons
([left](https://commons.wikimedia.org/wiki/File:Computer_mouse_single_click.ogg),
[right](https://commons.wikimedia.org/wiki/File:Computer_mouse_right_click.ogg)).

## Privacy

The app reads which key moved to pick a sound and its left/right position.
Nothing you type is saved, logged or sent anywhere.
