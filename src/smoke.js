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

    const { steady } = require('./audio-watch');
    const heard = [];
    const hear = steady((v) => heard.push(v), 40, 80);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    hear(true); await wait(10); hear(false); await wait(150); // a short chime
    check(heard.length === 0, 'auto-quiet ignores a short sound');
    hear(true); await wait(100); hear(false); await wait(20); hear(true); await wait(150); // a quiet moment
    check(heard.join() === 'true', 'auto-quiet holds through a quiet moment');
    hear(false); await wait(150);
    check(heard.join() === 'true,false', 'auto-quiet ends when the sound stops');

    const { DEFAULTS } = require('./settings');
    check(DEFAULTS.quietWhileMedia === false, 'auto-quiet starts switched off');

    const helper = path.join(__dirname, '..', 'native', 'bin',
      process.platform === 'win32' ? 'mech-audio.exe' : 'mech-audio');
    const answer = await new Promise((resolve) => {
      const child = require('child_process').spawn(helper, [process.execPath]);
      const timer = setTimeout(() => { child.kill(); resolve('no answer'); }, 5000);
      const done = (value) => { clearTimeout(timer); child.stdin.end(); resolve(value); };
      child.stdout.once('data', (d) => done(String(d).trim()));
      child.once('error', (err) => done(err.message));
    });
    check(['0', '1', 'unsupported'].includes(answer), `audio helper answers: ${answer}`);

    const { parseReleases } = require('./changelog');
    const releases = parseReleases([
      { tag_name: 'v1.0.9', body: '- Add [a thing](https://x.test) [skip ci]\n\n**Full Changelog**: https://x.test' },
      { tag_name: 'v1.0.8', prerelease: true, body: '- withdrawn' },
    ]);
    check(releases.length === 1 && releases[0].notes.join('|') === 'Add a thing', 'release notes are tidied');

    startHook();
    const status = getStatus();
    check(status.hook === 'running' || status.needsPermission, `keyboard hook: ${status.hook} ${status.error}`);

    // One screenshot of every tab, for a human to look at.
    win.show();
    const folder = process.env.MECH_SHOTS || path.join(app.getPath('userData'), 'screens');
    fs.mkdirSync(folder, { recursive: true });
    for (const page of ['switches', 'sound', 'settings', 'updates']) {
      const visible = await win.webContents.executeJavaScript(`(() => {
        document.querySelector('nav button[data-page="${page}"]').click();
        return [...document.querySelectorAll('.page:not([hidden])')].map((p) => p.id).join();
      })()`);
      check(visible === `page-${page}`, `${page} tab opens`);
      await wait(page === 'updates' ? 2500 : 600);
      if (page === 'switches') {
        const spare = await win.webContents.executeJavaScript(`(() => {
          const main = document.querySelector('main');
          const last = [...document.querySelectorAll('#sounds button')].pop();
          return Math.round(Math.min(main.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom,
            main.clientHeight - main.scrollHeight));
        })()`);
        check(spare >= 0, `all switches fit without scrolling (${spare})`);
      }
      if (page !== 'switches') {
        const over = await win.webContents.executeJavaScript(
          `document.querySelector('main').scrollHeight - document.querySelector('main').clientHeight`);
        check(over <= 0, `${page} tab fits without scrolling (${over})`);
      }
      fs.writeFileSync(path.join(folder, `${page}.png`), (await win.webContents.capturePage()).toPNG());
    }
    console.log(`Screenshots: ${folder}`);

    check(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  } catch (err) {
    check(false, err.stack || String(err));
  }
  process.exitCode = failed ? 1 : 0;
  app.once('quit', () => process.exit(failed ? 1 : 0));
  app.quit();
};
