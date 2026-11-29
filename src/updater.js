'use strict';
// Updates come from the GitHub releases of this repository, checked once a day.
// Nothing is downloaded or installed until the user asks for it, and asking always
// looks up the newest release again, so an older one that was shown earlier is
// never installed. Windows uses its installer; macOS uses mac-install.js, and falls
// back to opening the download when the app is somewhere it cannot replace itself.
const { app, net, shell, powerMonitor, Notification } = require('electron');
const fs = require('fs');
const path = require('path');
const mac = require('./mac-install');

const REPO = 'siddreddy07/mech-click';

// -1, 0 or 1, comparing versions such as 1.0.12 and 1.0.9.
function compare(a, b) {
  const parts = (v) => v.replace(/^v/, '').split('.').map(Number);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1;
  }
  return 0;
}

// The disk image for this Mac, or null when the release has none.
function macDownload(release) {
  const arch = process.arch === 'arm64' || app.runningUnderARM64Translation ? 'arm64' : 'x64';
  const asset = (release.assets || []).find((a) => String(a.name).endsWith(`-${arch}.dmg`));
  const url = String((asset && asset.browser_download_url) || '');
  if (!url.startsWith(`https://github.com/${REPO}/`)) return null;
  const digest = /^sha256:([0-9a-f]{64})$/.exec(asset.digest || '');
  return { url, name: asset.name, size: asset.size, sha256: digest ? digest[1] : '' };
}

const day = (date = new Date()) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

// Milliseconds until just after the next local midnight.
function untilTomorrow(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5) - now;
}

// state: idle | checking | current | available | downloading | installing | error
// version: the newest release found. failed: the last attempt did not work.
// opened: the Mac download was opened in the browser.
function createUpdater(onChange, onOpen) {
  let info = { state: 'idle', version: '', percent: 0, failed: false, opened: false };
  let windows = null;
  let latest = ''; // newer version found by the most recent successful check
  let download = null; // the Mac disk image for that version
  let announced = '';
  let busy = false;

  // Remembers today's successful check, so a restart does not check again.
  const recordFile = () => path.join(app.getPath('userData'), 'update-check.json');

  function readRecord() {
    try {
      return JSON.parse(fs.readFileSync(recordFile(), 'utf8')) || {};
    } catch {
      return {};
    }
  }

  function saveRecord() {
    try {
      fs.writeFileSync(recordFile(), JSON.stringify({ date: day(), available: latest }));
    } catch (err) {
      console.error('Could not save the update check:', err.message);
    }
  }

  function set(state, extra = {}) {
    info = { state, version: latest, percent: 0, failed: false, opened: false, ...extra };
    onChange();
  }

  // After a failure, keep offering the update that is already known.
  const fail = () => set(latest ? 'available' : 'error', { failed: true });

  function announce() {
    if (announced === latest || !Notification.isSupported()) return;
    announced = latest;
    const note = new Notification({
      title: 'Mech Click update available',
      body: `Version ${latest} is ready when you are. Click to see it.`,
      silent: true,
    });
    note.on('click', onOpen); // opens the window; installs nothing
    note.show();
  }

  function setupWindows() {
    ({ autoUpdater: windows } = require('electron-updater'));
    windows.autoDownload = false;
    windows.autoInstallOnAppQuit = false;
    windows.on('download-progress', (p) => set('downloading', { percent: Math.round(p.percent) }));
    // Failures also reject the call that caused them, which is handled there.
    windows.on('error', (err) => console.error('Update failed:', err.message));
  }

  // Asks for the newest release. Returns '' when this copy is already up to date.
  async function findNewer() {
    let found = '';
    if (windows) {
      const result = await windows.checkForUpdates();
      found = (result && result.updateInfo && result.updateInfo.version) || '';
    } else {
      const response = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      // 404 means there is no release.
      if (!response.ok && response.status !== 404) throw new Error(`GitHub answered ${response.status}`);
      download = null;
      if (response.ok) {
        const release = await response.json();
        found = String(release.tag_name || '').replace(/^v/, '');
        download = macDownload(release);
      }
    }
    return found && compare(found, app.getVersion()) > 0 ? found : '';
  }

  // Looks the release up and updates what is shown. Never downloads.
  async function refresh() {
    set('checking');
    latest = await findNewer();
    saveRecord();
    set(latest ? 'available' : 'current');
  }

  // Runs one job at a time. A failed check is not recorded, so it is tried again.
  async function run(job) {
    if (!app.isPackaged || busy) return;
    busy = true;
    try {
      await job();
    } catch (err) {
      console.error('Update failed:', err.message);
      fail();
    } finally {
      busy = false;
    }
  }

  const check = () => run(async () => {
    await refresh();
    if (latest) announce();
  });

  // The user asked for the update: fetch whatever is newest right now.
  const install = () => run(async () => {
    await refresh();
    if (!latest) return; // the release was withdrawn
    if (!windows) {
      if (download && download.sha256 && mac.canInstall()) {
        set('downloading');
        const dmg = await mac.download(download, (percent) => set('downloading', { percent }));
        set('installing');
        // Leave the message on screen for a moment before the app closes.
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await mac.start(dmg, download.sha256);
        app.quit();
        return;
      }
      await shell.openExternal((download && download.url) || `https://github.com/${REPO}/releases/latest`);
      set('available', { opened: true });
      return;
    }
    set('downloading');
    await windows.downloadUpdate();
    set('installing');
    // Leave the message on screen for a moment, then show the installer's progress.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    windows.quitAndInstall(false, true);
  });

  // The automatic check: at most one successful check per day.
  function daily() {
    if (net.isOnline() && readRecord().date !== day()) check();
  }

  // For a computer that stays on overnight.
  function atMidnight() {
    setTimeout(() => {
      daily();
      atMidnight();
    }, untilTomorrow());
  }

  // What the update button does.
  const act = () => (latest ? install() : check());

  function start() {
    if (!app.isPackaged) return;
    if (process.platform === 'win32') setupWindows();
    // Keep showing an update that was found earlier and not installed.
    const { available } = readRecord();
    if (available && compare(available, app.getVersion()) > 0) {
      latest = available;
      set('available');
    }
    powerMonitor.on('resume', daily);
    powerMonitor.on('unlock-screen', daily);
    atMidnight();
    daily();
  }

  return { start, act, daily, get: () => info };
}

module.exports = { createUpdater, compare, untilTomorrow };
