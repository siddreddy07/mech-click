'use strict';
const {
  app, BrowserWindow, Tray, Menu, ipcMain, nativeImage,
  globalShortcut, systemPreferences, shell, dialog, screen,
} = require('electron');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { DEFAULTS, SOUNDS, sanitize } = require('./settings');
const { describeKey } = require('./keys');
const { createUpdater } = require('./updater');
const { createAudioWatch } = require('./audio-watch');
const { createChangelog } = require('./changelog');

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';
const SMOKE = process.argv.includes('--smoke');
// The Buy me a coffee page. While this is empty the installed app hides the button,
// and a copy run from source shows it as a preview that opens nothing.
const SUPPORT_URL = 'https://buymeacoffee.com/siddharthreddy';
const HOTKEY = isMac ? 'Control+Alt+Command+K' : 'Control+Alt+Shift+K';
const HOTKEY_LABEL = isMac ? '⌃⌥⌘K' : 'Ctrl+Alt+Shift+K';

app.setName('Mech Click');
if (isWin) app.setAppUserModelId('app.mechclick.desktop');
if (SMOKE) app.setPath('userData', path.join(app.getPath('temp'), 'mech-click-smoke'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;
let tray = null;
let hook = null;
let quitting = false;
let settings = { ...DEFAULTS };
let status = { hook: 'starting', needsPermission: false, error: '' };
let saveTimer = null;
let updatedFrom = ''; // the version this copy replaced, until the app is restarted

let updateShown = '';
const updater = createUpdater(() => {
  broadcast();
  const { state, version } = updater.get();
  if (updateShown === `${state} ${version}`) return;
  updateShown = `${state} ${version}`;
  refreshChrome();
}, () => showWindow('updates'));

const changelog = createChangelog();

const helperName = isWin ? 'mech-audio.exe' : 'mech-audio';
const audio = createAudioWatch({
  helper: app.isPackaged
    ? path.join(process.resourcesPath, helperName)
    : path.join(__dirname, '..', 'native', 'bin', helperName),
  // Windows reports the program that plays; on a Mac, everything inside the app bundle is ours.
  ignore: isMac ? process.execPath.replace(/(\.app)\/.*$/, '$1/') : process.execPath,
  onChange: () => {
    broadcast();
    refreshTooltip();
  },
});

// True while the key sounds are held back because something else is playing.
const quiet = () => settings.quietWhileMedia && audio.get().playing;

// Listen for other apps only while the option is on.
function watchAudio() {
  if (SMOKE) return;
  if (settings.enabled && settings.quietWhileMedia) audio.start();
  else audio.stop();
}

const asset = (name) => path.join(__dirname, '..', 'assets', name);
const image = (name) => nativeImage.createFromPath(asset(name));

/* ---------- settings ---------- */

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    settings = sanitize({ ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) });
  } catch {
    settings = { ...DEFAULTS };
  }
}

function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (err) {
    console.error('Could not save settings:', err.message);
  }
}

function update(patch) {
  const before = settings;
  settings = sanitize({ ...settings, ...patch });
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettings, 300);
  if (before.launchAtLogin !== settings.launchAtLogin) applyLoginItem();
  if (['enabled', 'quietWhileMedia'].some((k) => before[k] !== settings[k])) watchAudio();
  broadcast();
  // Menus only show these values, so skip rebuilding while a slider is dragged.
  if (['enabled', 'mouse', 'quietWhileMedia', 'sound', 'volume', 'pitch'].some((k) => before[k] !== settings[k])) refreshChrome();
}

const toggle = () => update({ enabled: !settings.enabled });

function applyLoginItem() {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin, args: ['--hidden'] });
}

const snapshot = () => ({
  settings,
  status,
  sounds: SOUNDS,
  platform: process.platform,
  hotkey: HOTKEY_LABEL,
  version: app.getVersion(),
  update: updater.get(),
  canUpdate: app.isPackaged,
  support: SUPPORT_URL ? 'ready' : (app.isPackaged ? '' : 'preview'),
  updatedFrom,
  media: audio.get(),
});

function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('state', snapshot());
}

/* ---------- recordings ---------- */

// Returns { 'press/SPACE': bytes, ... } for one switch, or for the mouse.
function loadSamples(id) {
  if (id !== 'mouse' && !SOUNDS.some((s) => s.id === id)) return {};
  const root = id === 'mouse' ? 'mouse' : path.join('switches', id);
  const samples = {};
  for (const direction of ['press', 'release']) {
    const folder = asset(path.join(root, direction));
    for (const file of fs.readdirSync(folder)) {
      samples[`${direction}/${path.parse(file).name}`] = fs.readFileSync(path.join(folder, file));
    }
  }
  return samples;
}

/* ---------- window, tray, dock ---------- */

function createWindow() {
  win = new BrowserWindow({
    width: 420,
    height: Math.min(620, screen.getPrimaryDisplay().workAreaSize.height - 40),
    useContentSize: true,
    show: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Mech Click',
    backgroundColor: '#fff4f7',
    icon: image('icon-on.png'),
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac ? {} : { titleBarOverlay: { color: '#fff4f7', symbolColor: '#4a1630', height: 36 } }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // The window plays the sounds, so it must stay awake while hidden.
      backgroundThrottling: false,
    },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
  });
  win.webContents.on('render-process-gone', () => {
    if (!quitting) win.reload();
  });
  return win.loadFile(path.join(__dirname, 'ui', 'index.html'));
}

// page: the tab to open, or nothing to keep the current one.
function showWindow(page) {
  if (!win) return;
  if (page) win.webContents.send('navigate', page);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function menuTemplate() {
  const steps = (key, values, label) =>
    values.map((v) => ({
      label: label(v),
      type: 'radio',
      checked: Math.abs(settings[key] - v) < 0.001,
      click: () => update({ [key]: v }),
    }));
  return [
    { label: 'Sound on', type: 'checkbox', checked: settings.enabled, click: toggle },
    {
      label: 'Mouse clicks',
      type: 'checkbox',
      checked: settings.mouse,
      click: () => update({ mouse: !settings.mouse }),
    },
    {
      label: 'Quiet while videos or music play',
      type: 'checkbox',
      checked: settings.quietWhileMedia,
      click: () => update({ quietWhileMedia: !settings.quietWhileMedia }),
    },
    { type: 'separator' },
    {
      label: 'Switch',
      submenu: SOUNDS.map((s) => ({
        label: `${s.name}  (${s.type})`,
        type: 'radio',
        checked: settings.sound === s.id,
        click: () => update({ sound: s.id }),
      })),
    },
    { label: 'Volume', submenu: steps('volume', [0.2, 0.4, 0.6, 0.8, 1], (v) => `${v * 100}%`) },
    { label: 'Pitch', submenu: steps('pitch', [-8, -4, 0, 4, 8], (v) => (v > 0 ? `+${v}` : `${v}`)) },
    { type: 'separator' },
    { label: 'Open settings…', click: () => showWindow() },
  ];
}

// The update entry in the tray menu.
function updateItem() {
  const { state, version } = updater.get();
  const label = {
    available: process.platform === 'darwin' ? `Get update ${version}…` : `Update to ${version}`,
    downloading: `Downloading update ${version}…`,
    installing: `Installing update ${version}…`,
    checking: 'Checking for updates…',
  }[state] || 'Check for updates';
  // The result appears on the Updates page, so open it.
  const click = () => {
    showWindow('updates');
    updater.act();
  };
  return { label, enabled: !['checking', 'downloading', 'installing'].includes(state), click };
}

function refreshTooltip() {
  if (!tray) return;
  let text = settings.enabled ? 'on' : 'off';
  if (settings.enabled && quiet()) text = 'quiet while other audio plays';
  tray.setToolTip(`Mech Click: ${text}`);
}

function refreshChrome() {
  const state = settings.enabled ? 'on' : 'off';
  if (tray) {
    tray.setImage(image(`tray-${state}.png`));
    refreshTooltip();
    tray.setContextMenu(Menu.buildFromTemplate([
      ...menuTemplate(),
      updateItem(),
      { label: 'Quit Mech Click', click: () => app.quit() },
    ]));
  }
  if (isMac && app.dock) {
    app.dock.setMenu(Menu.buildFromTemplate(menuTemplate()));
    app.dock.setIcon(image(`icon-${state}.png`));
  }
  if (isWin && win && !win.isDestroyed()) win.setIcon(image(`icon-${state}.png`));
}

// Right-click menu on the Windows taskbar icon.
function setJumpList() {
  if (!isWin || !app.isPackaged) return;
  const task = (title, args, description) => ({
    program: process.execPath,
    arguments: args,
    title,
    description,
    iconPath: process.execPath,
    iconIndex: 0,
  });
  app.setUserTasks([
    task('Turn sound on / off', '--toggle', 'Switch key sounds on or off'),
    task('Next switch', '--next', 'Try the next switch sound'),
    task('Open settings', '--show', 'Open Mech Click'),
  ]);
}

function handleArgs(argv) {
  if (argv.includes('--toggle')) return toggle();
  if (argv.includes('--next')) {
    const i = SOUNDS.findIndex((s) => s.id === settings.sound);
    return update({ sound: SOUNDS[(i + 1) % SOUNDS.length].id });
  }
  showWindow();
}

/* ---------- global keyboard and mouse ---------- */

// Keys currently held, so auto-repeat can be told apart from a new press.
// Entries expire in case a release is never delivered (lock screen, secure input).
const held = new Map();
const HELD_EXPIRY_MS = 700;

function send(event) {
  if (win && !win.isDestroyed()) win.webContents.send('input', event);
}

function onKey(type, code) {
  const now = Date.now();
  if (type === 'down') {
    const repeat = held.has(code) && now - held.get(code) < HELD_EXPIRY_MS;
    held.set(code, now);
    if (!settings.enabled || quiet() || (repeat && !settings.repeat)) return;
  } else {
    held.delete(code);
    if (!settings.enabled || quiet() || !settings.keyUp) return;
  }
  send({ type, ...describeKey(code) });
}

function onMouse(type, button) {
  if (!settings.enabled || quiet() || !settings.mouse) return;
  send({ device: 'mouse', type, button });
}

function startHook() {
  if (hook) return;
  if (isMac && !systemPreferences.isTrustedAccessibilityClient(false)) {
    status = { hook: 'waiting', needsPermission: true, error: '' };
    broadcast();
    setTimeout(startHook, 2000);
    return;
  }
  try {
    const { uIOhook } = require('uiohook-napi');
    uIOhook.on('keydown', (e) => onKey('down', e.keycode));
    uIOhook.on('keyup', (e) => onKey('up', e.keycode));
    uIOhook.on('mousedown', (e) => onMouse('down', e.button));
    uIOhook.on('mouseup', (e) => onMouse('up', e.button));
    uIOhook.start();
    hook = uIOhook;
    status = { hook: 'running', needsPermission: false, error: '' };
  } catch (err) {
    status = { hook: 'failed', needsPermission: false, error: String(err.message || err) };
    console.error('Keyboard hook failed:', err);
  }
  broadcast();
}

/* ---------- after an update, and removal ---------- */

// Notes whether this start follows an update.
function noteVersion() {
  const file = path.join(app.getPath('userData'), 'version.txt');
  let before = '';
  try {
    before = fs.readFileSync(file, 'utf8').trim();
  } catch { /* first start */ }
  if (before === app.getVersion()) return;
  // Versions before 1.0.3 kept no note, but the installer says when it updated.
  if (before) updatedFrom = before;
  else if (process.argv.includes('--updated')) updatedFrom = 'earlier';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, app.getVersion());
  } catch (err) {
    console.error('Could not save the version:', err.message);
  }
}

// macOS has no uninstaller, so the app removes itself. Windows has one in Settings.
async function uninstall() {
  if (!isMac || !app.isPackaged) return;
  const { response, checkboxChecked } = await dialog.showMessageBox(win, {
    type: 'question',
    message: 'Uninstall Mech Click?',
    detail: 'The app will be moved to the Bin and will no longer start at login.',
    checkboxLabel: 'Also remove my settings',
    buttons: ['Move to Bin', 'Keep Mech Click'],
    defaultId: 1,
    cancelId: 1,
  });
  if (response !== 0) return;
  app.setLoginItemSettings({ openAtLogin: false });
  try {
    await shell.trashItem(process.execPath.replace(/(\.app)\/.*$/, '$1'));
  } catch (err) {
    applyLoginItem();
    await dialog.showMessageBox(win, {
      type: 'warning',
      message: 'Mech Click could not move itself to the Bin',
      detail: `Quit it, then drag it from Applications to the Bin.\n\n${err.message}`,
    });
    return;
  }
  await dialog.showMessageBox(win, {
    message: 'Mech Click is in the Bin. Bye for now!',
    detail: 'You can also remove it under Privacy & Security → Accessibility.',
  });
  if (checkboxChecked) {
    clearTimeout(saveTimer);
    saveTimer = null;
    await shell.trashItem(app.getPath('userData')).catch((err) => console.warn(err.message));
  }
  app.quit();
}

/* ---------- lifecycle ---------- */

ipcMain.handle('state:get', () => snapshot());
ipcMain.handle('samples:get', (_e, id) => loadSamples(id));
ipcMain.on('state:set', (_e, patch) => {
  if (patch && typeof patch === 'object') update(patch);
});
ipcMain.on('permission:open', () => {
  if (!isMac) return;
  // After an update, macOS can keep a stale entry that looks allowed but is not. Clear it, so
  // the switch the user is about to turn on belongs to this version.
  if (updatedFrom && !systemPreferences.isTrustedAccessibilityClient(false)) {
    try {
      execFileSync('/usr/bin/tccutil', ['reset', 'Accessibility', 'app.mechclick.desktop'], { timeout: 3000 });
    } catch (err) {
      console.warn('Could not clear the old permission:', err.message);
    }
  }
  systemPreferences.isTrustedAccessibilityClient(true);
  shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
});
ipcMain.on('app:quit', () => app.quit());
ipcMain.on('app:uninstall', () => uninstall());
ipcMain.on('support:open', () => {
  if (SUPPORT_URL) shell.openExternal(SUPPORT_URL);
});
ipcMain.handle('changelog:get', (_e, force) => changelog.get(force === true));
ipcMain.on('update:act', () => updater.act());
ipcMain.on('network:online', () => {
  if (app.isPackaged && !SMOKE) updater.daily();
});

if (!SMOKE && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => handleArgs(argv));

  app.whenReady().then(async () => {
    loadSettings();
    if (!SMOKE) noteVersion();
    if (isMac) {
      Menu.setApplicationMenu(Menu.buildFromTemplate([
        { role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' },
      ]));
    }
    await createWindow();

    tray = new Tray(image('tray-on.png'));
    if (!isMac) tray.on('click', () => showWindow());
    refreshChrome();
    setJumpList();
    applyLoginItem();

    if (SMOKE) return require('./smoke')({ app, win, startHook, getStatus: () => status });

    if (!globalShortcut.register(HOTKEY, toggle)) {
      console.warn('Shortcut already in use:', HOTKEY);
    }
    startHook();
    watchAudio();
    updater.start();

    const openedAtLogin = process.argv.includes('--hidden')
      || (isMac && app.getLoginItemSettings().wasOpenedAtLogin);
    if (updatedFrom) showWindow('updates');
    else if (!openedAtLogin || status.needsPermission) showWindow();
  });

  app.on('activate', () => showWindow()); // dock icon click
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (saveTimer) saveSettings();
    if (hook) hook.stop();
    audio.stop();
  });
}
