'use strict';
// Tells when another app is playing sound (a video, music, a call), so the key
// sounds can stay out of the way. A small helper program does the listening; it
// only reports yes or no and never records anything.
const { spawn } = require('child_process');
const fs = require('fs');

const START_AFTER = 800; // ignore a short chime
const STOP_AFTER = 3000; // ignore a quiet moment in a film
const MAX_RESTARTS = 3;

// Turns the helper's raw yes/no into a steady one.
function steady(onChange, startAfter = START_AFTER, stopAfter = STOP_AFTER) {
  let value = false;
  let timer = null;
  const set = (next) => {
    clearTimeout(timer);
    timer = null;
    if (next === value) return;
    timer = setTimeout(() => {
      timer = null;
      value = next;
      onChange(value);
    }, next ? startAfter : stopAfter);
  };
  set.reset = () => {
    clearTimeout(timer);
    timer = null;
    if (!value) return;
    value = false;
    onChange(false);
  };
  return set;
}

// helper: path of the program. ignore: what identifies this app's own sound.
function createAudioWatch({ helper, ignore, onChange }) {
  let child = null;
  let wanted = false;
  let restarts = 0;
  let retry = null;
  let info = { supported: true, playing: false };

  const publish = (patch) => {
    info = { ...info, ...patch };
    onChange(info);
  };
  const report = steady((playing) => publish({ playing }));

  function lost() {
    child = null;
    report.reset();
    if (!wanted) return;
    if (restarts++ < MAX_RESTARTS) retry = setTimeout(launch, 2000);
    else publish({ supported: false });
  }

  function launch() {
    if (!wanted || child) return;
    if (!fs.existsSync(helper)) {
      publish({ supported: false });
      return;
    }
    const started = spawn(helper, [ignore], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    child = started;
    let text = '';
    started.stdout.on('data', (data) => {
      if (child !== started) return;
      text += data;
      const lines = text.split(/\r?\n/);
      text = lines.pop();
      for (const line of lines) {
        if (line === '1' || line === '0') report(line === '1');
        else if (line === 'unsupported') {
          wanted = false;
          publish({ supported: false });
        }
      }
    });
    started.stdin.on('error', () => {});
    const end = () => {
      if (child === started) lost();
    };
    started.on('error', end);
    started.on('exit', end);
  }

  function start() {
    if (wanted) return;
    wanted = true;
    restarts = 0;
    publish({ supported: true });
    launch();
  }

  function stop() {
    wanted = false;
    clearTimeout(retry);
    const running = child;
    child = null;
    if (running) running.kill();
    report.reset();
  }

  return { start, stop, get: () => info };
}

module.exports = { createAudioWatch, steady };
