'use strict';
// Updating on a Mac. Without an Apple certificate the usual updater cannot install, so the app
// downloads the disk image itself, checks it, and hands it to install.sh, which swaps the app
// after it has quit. A download made by the app is not quarantined, so macOS does not block it.
const { app, net } = require('electron');
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const bundle = () => process.execPath.replace(/(\.app)\/.*$/, '$1');

// False when the app cannot replace itself: run from the disk image, from the temporary place
// macOS uses for quarantined apps, renamed, or in a folder this user cannot write to.
function canInstall() {
  const target = bundle();
  if (path.basename(target) !== 'Mech Click.app') return false;
  if (target.startsWith('/Volumes/') || target.includes('/AppTranslocation/')) return false;
  try {
    fs.accessSync(path.dirname(target), fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

// Saves a release file and returns its path, only if it matches the published checksum.
async function download(asset, onPercent) {
  const folder = fs.mkdtempSync(path.join(app.getPath('temp'), 'mech-click-update-'));
  const file = path.join(folder, path.basename(asset.name));
  try {
    const response = await net.fetch(asset.url);
    if (!response.ok) throw new Error(`Download answered ${response.status}`);
    const hash = crypto.createHash('sha256');
    const handle = await fs.promises.open(file, 'w');
    let received = 0;
    let shown = -1;
    try {
      for await (const chunk of response.body) {
        await handle.writeFile(chunk);
        hash.update(chunk);
        received += chunk.length;
        const percent = asset.size ? Math.min(100, Math.floor((received / asset.size) * 100)) : 0;
        if (percent !== shown) onPercent((shown = percent));
      }
    } finally {
      await handle.close();
    }
    if (hash.digest('hex') !== asset.sha256) throw new Error('The download does not match its checksum');
    return file;
  } catch (err) {
    fs.rmSync(folder, { recursive: true, force: true });
    throw err;
  }
}

// Starts the installer on its own; it waits for this app to quit before doing anything.
function start(dmg, sha256) {
  // Run a copy of the script, because the one inside the app is about to be replaced.
  const script = path.join(path.dirname(dmg), 'install.sh');
  fs.copyFileSync(path.join(process.resourcesPath, 'install.sh'), script);
  const log = fs.openSync(path.join(app.getPath('userData'), 'update.log'), 'w');
  const child = spawn('/bin/bash', [
    script, '--dmg', dmg, '--sha256', sha256,
    '--dest', path.dirname(bundle()), '--wait-pid', String(process.pid),
  ], { detached: true, stdio: ['ignore', log, log] });
  fs.closeSync(log);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

module.exports = { canInstall, download, start };
