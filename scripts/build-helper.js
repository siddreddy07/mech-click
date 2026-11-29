'use strict';
// Builds the small program that tells Mech Click when other apps are playing sound.
// Windows uses the C# compiler that is part of Windows; macOS uses clang (Xcode tools).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'native', 'bin');
const source = (name) => path.join(root, 'native', name);
fs.mkdirSync(bin, { recursive: true });

// A running copy of the app keeps the helper locked, so leave an up-to-date one alone.
const built = path.join(bin, process.platform === 'win32' ? 'mech-audio.exe' : 'mech-audio');
const code = source(process.platform === 'win32' ? 'mech-audio-win.cs' : 'mech-audio-mac.c');
if (fs.existsSync(built) && fs.statSync(built).mtimeMs >= fs.statSync(code).mtimeMs) process.exit(0);

if (process.platform === 'win32') {
  const compiler = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  execFileSync(compiler, [
    '/nologo', '/optimize+', '/platform:anycpu', '/target:exe',
    `/out:${path.join(bin, 'mech-audio.exe')}`, source('mech-audio-win.cs'),
  ], { stdio: 'inherit' });
} else if (process.platform === 'darwin') {
  execFileSync('clang', [
    '-O2', '-Wall', '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=11.0',
    '-framework', 'CoreAudio', '-o', path.join(bin, 'mech-audio'), source('mech-audio-mac.c'),
  ], { stdio: 'inherit' });
}
