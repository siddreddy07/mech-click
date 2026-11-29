'use strict';
const {
  app, BrowserWindow, Tray, Menu, ipcMain, nativeImage,
  globalShortcut, systemPreferences, shell,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { DEFAULTS, SOUNDS, sanitize } = require('./settings');
const { describeKey } = require('./keys');
const { createUpdater } = require('./updater');

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';
const SMOKE = process.argv.includes('--smoke');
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

let updateShown = '';
const updater = createUpdater(() => {
  broadcast();
  const { state, version } = updater.get();
  if (updateShown === `${state} ${version}`) return;
  updateShown = `${state} ${version}`;
  refreshChrome();
});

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
  broadcast();
  // Menus only show these values, so skip rebuilding while a slider is dragged.
  if (['enabled', 'mouse', 'sound', 'volume', 'pitch'].some((k) => before[k] !== settings[k])) refreshChrome();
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
    width: 400,
    height: 720,
    show: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Mech Click',
    backgroundColor: '#efe9ff',
    icon: image('icon-on.png'),
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac ? {} : { titleBarOverlay: { color: '#efe9ff', symbolColor: '#3b2f63', height: 36 } }),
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

function showWindow() {
  if (!win) return;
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
    { label: 'Open settings…', click: showWindow },
  ];
}

// The update entry in the tray menu.
function updateItem() {
  const { state, version } = updater.get();
  const label = {
    available: process.platform === 'darwin' ? `Get update ${version}…` : `Update to ${version}`,
    downloading: `Downloading update ${version}…`,
    checking: 'Checking for updates…',
  }[state] || 'Check for updates';
  return { label, enabled: !['checking', 'downloading'].includes(state), click: () => updater.act() };
}

function refreshChrome() {
  const state = settings.enabled ? 'on' : 'off';
  if (tray) {
    tray.setImage(image(`tray-${state}.png`));
    tray.setToolTip(`Mech Click: ${settings.enabled ? 'on' : 'off'}`);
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

// The dock keycap dips while you type.
let squishTimer = null;
function squishDock() {
  if (!isMac || !app.dock || !settings.dockBounce || squishTimer) return;
  app.dock.setIcon(image('icon-press.png'));
  squishTimer = setTimeout(() => {
    app.dock.setIcon(image(`icon-${settings.enabled ? 'on' : 'off'}.png`));
    squishTimer = setTimeout(() => { squishTimer = null; }, 60);
  }, 90);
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
    if (!settings.enabled || (repeat && !settings.repeat)) return;
    squishDock();
  } else {
    held.delete(code);
    if (!settings.enabled || !settings.keyUp) return;
  }
  send({ type, ...describeKey(code) });
}

function onMouse(type, button) {
  if (!settings.enabled || !settings.mouse) return;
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

/* ---------- lifecycle ---------- */

ipcMain.handle('state:get', () => snapshot());
ipcMain.handle('samples:get', (_e, id) => loadSamples(id));
ipcMain.on('state:set', (_e, patch) => {
  if (patch && typeof patch === 'object') update(patch);
});
ipcMain.on('permission:open', () => {
  if (!isMac) return;
  systemPreferences.isTrustedAccessibilityClient(true);
  shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
});
ipcMain.on('app:quit', () => app.quit());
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
    if (isMac) {
      Menu.setApplicationMenu(Menu.buildFromTemplate([
        { role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' },
      ]));
    }
    await createWindow();

    tray = new Tray(image('tray-on.png'));
    if (!isMac) tray.on('click', showWindow);
    refreshChrome();
    setJumpList();
    applyLoginItem();

    if (SMOKE) return require('./smoke')({ app, win, startHook, getStatus: () => status });

    if (!globalShortcut.register(HOTKEY, toggle)) {
      console.warn('Shortcut already in use:', HOTKEY);
    }
    startHook();
    updater.start();

    const openedAtLogin = process.argv.includes('--hidden')
      || (isMac && app.getLoginItemSettings().wasOpenedAtLogin);
    if (!openedAtLogin || status.needsPermission) showWindow();
  });

  app.on('activate', showWindow); // dock icon click
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (saveTimer) saveSettings();
    if (hook) hook.stop();
  });
}
