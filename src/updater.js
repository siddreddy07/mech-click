'use strict';
// Updates come from the GitHub releases of this repository, checked once a day.
// Windows downloads and installs them itself. macOS only allows that for apps
// signed with an Apple certificate, so there the app links to the new download.
const { app, net, shell, powerMonitor, Notification } = require('electron');
const fs = require('fs');
const path = require('path');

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

const day = (date = new Date()) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

// Milliseconds until just after the next local midnight.
function untilTomorrow(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5) - now;
}

// state: idle | checking | current | downloading | ready | available | error
function createUpdater(onChange) {
  let info = { state: 'idle', version: '' };
  let windows = null;
  let announced = '';

  // Remembers today's successful check, so a restart does not check again.
  const recordFile = () => path.join(app.getPath('userData'), 'update-check.json');

  function readRecord() {
    try {
      return JSON.parse(fs.readFileSync(recordFile(), 'utf8')) || {};
    } catch {
      return {};
    }
  }

  function saveRecord(available = '') {
    try {
      fs.writeFileSync(recordFile(), JSON.stringify({ date: day(), available }));
    } catch (err) {
      console.error('Could not save the update check:', err.message);
    }
  }

  const set = (state, version = '') => {
    info = { state, version };
    onChange();
  };

  function announce(version, body) {
    if (announced === version || !Notification.isSupported()) return;
    announced = version;
    const note = new Notification({ title: `Mech Click ${version} is available`, body });
    note.on('click', () => act());
    note.show();
  }

  function setupWindows() {
    ({ autoUpdater: windows } = require('electron-updater'));
    windows.autoDownload = true;
    windows.autoInstallOnAppQuit = true;
    windows.on('checking-for-update', () => set('checking'));
    windows.on('update-not-available', () => {
      saveRecord();
      set('current');
    });
    windows.on('update-available', (u) => set('downloading', u.version));
    windows.on('update-downloaded', (u) => {
      saveRecord();
      set('ready', u.version);
      announce(u.version, 'Click to restart and install it now, or it installs when you quit.');
    });
    windows.on('error', (err) => {
      console.error('Update failed:', err.message);
      set('error');
    });
  }

  async function checkMac() {
    set('checking');
    const response = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    // 404 means nothing has been released yet.
    if (!response.ok && response.status !== 404) throw new Error(`GitHub answered ${response.status}`);
    const latest = response.ok ? String((await response.json()).tag_name || '').replace(/^v/, '') : '';
    if (!latest || compare(latest, app.getVersion()) <= 0) {
      saveRecord();
      return set('current');
    }
    saveRecord(latest);
    set('available', latest);
    announce(latest, 'Click to open the download page.');
  }

  // A failed check is not recorded, so it is tried again when the network returns.
  async function check() {
    if (!app.isPackaged || !net.isOnline()) return;
    if (['checking', 'downloading', 'ready'].includes(info.state)) return;
    try {
      if (windows) await windows.checkForUpdates();
      else if (process.platform === 'darwin') await checkMac();
    } catch (err) {
      console.error('Update check failed:', err.message);
      set('error');
    }
  }

  // The automatic check: at most one successful check per day.
  function daily() {
    if (readRecord().date !== day()) check();
  }

  // For a computer that stays on overnight.
  function atMidnight() {
    setTimeout(() => {
      daily();
      atMidnight();
    }, untilTomorrow());
  }

  // What the update button does in the current state.
  function act() {
    if (info.state === 'ready') windows.quitAndInstall(true, true);
    else if (info.state === 'available') shell.openExternal(`https://github.com/${REPO}/releases/latest`);
    else check();
  }

  function start() {
    if (!app.isPackaged) return;
    if (process.platform === 'win32') setupWindows();
    // Keep showing an update found earlier today (macOS, where the user installs it).
    const { available } = readRecord();
    if (!windows && available && compare(available, app.getVersion()) > 0) set('available', available);
    powerMonitor.on('resume', daily);
    powerMonitor.on('unlock-screen', daily);
    atMidnight();
    daily();
  }

  return { start, act, daily, get: () => info };
}

module.exports = { createUpdater, compare, untilTomorrow };
