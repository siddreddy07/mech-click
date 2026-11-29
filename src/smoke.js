'use strict';
// `npm test`: decodes every recording, checks the window and the keyboard hook, then quits.
const fs = require('fs');
const path = require('path');

module.exports = async function smoke({ app, win, startHook, getStatus }) {
  let failed = false;
  const check = (ok, text) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
    if (!ok) failed = true;
  };
  const errors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });

  try {
    const report = await win.webContents.executeJavaScript(`(async () => {
      const out = [];
      for (const s of (await window.mech.get()).sounds) {
        const bank = await window.MechEngine.load(s.id);
        const clips = Object.values((bank && bank.buffers) || {});
        out.push({ id: s.id, clips: clips.length, peak: bank ? bank.peak : 0,
          lag: Math.max(0, ...clips.map((c) => c.offset)) });
      }
      return out;
    })()`);
    for (const r of report) {
      check(r.clips >= 6 && r.peak > 0.01,
        `${r.id}: ${r.clips} recordings, peak ${r.peak.toFixed(2)}, longest lead-in ${(r.lag * 1000).toFixed(0)} ms`);
    }

    const buttons = await win.webContents.executeJavaScript(`document.querySelectorAll('#sounds button').length`);
    check(buttons === report.length, `settings window shows ${buttons} switches`);

    const mouse = await win.webContents.executeJavaScript(
      `window.MechEngine.load('mouse').then((b) => Object.keys(b.buffers).sort().join(' '))`);
    check(mouse === 'press/left press/right release/left release/right', `mouse recordings: ${mouse}`);

    // Press and release through the real engine, silently.
    await win.webContents.executeJavaScript(`(async () => {
      const s = (await window.mech.get()).settings;
      window.MechEngine.apply({ ...s, volume: 0 });
      await window.MechEngine.load(s.sound);
      for (const sample of ['SPACE', 'ENTER', 'BACKSPACE', 'GENERIC_R4']) {
        window.MechEngine.play({ type: 'down', sample });
        window.MechEngine.play({ type: 'up', sample });
      }
    })()`);

    const { compare, untilTomorrow } = require('./updater');
    check(compare('1.0.12', '1.0.9') === 1 && compare('v1.0.0', '1.0.0') === 0 && compare('1.0.9', '1.1.0') === -1,
      'version comparison');
    check(untilTomorrow(new Date(2026, 0, 31, 23, 59, 0)) === 65000, 'next daily check is just after midnight');
    check(typeof require('electron-updater').autoUpdater.checkForUpdates === 'function', 'updater library loads');

    startHook();
    const status = getStatus();
    check(status.hook === 'running' || status.needsPermission, `keyboard hook: ${status.hook} ${status.error}`);

    win.show();
    await new Promise((r) => setTimeout(r, 1200));
    const shot = await win.webContents.capturePage();
    const file = process.env.MECH_SHOT || path.join(app.getPath('userData'), 'window.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, shot.toPNG());
    console.log(`Screenshot: ${file}`);

    check(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  } catch (err) {
    check(false, err.stack || String(err));
  }
  process.exitCode = failed ? 1 : 0;
  app.once('quit', () => process.exit(failed ? 1 : 0));
  app.quit();
};
