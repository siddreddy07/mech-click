'use strict';

// Recordings of real switches, in assets/switches/<id>/ (MIT, see LICENSE.txt there).
const SOUNDS = [
  { id: 'cream', name: 'NK Cream', type: 'Linear', color: '#f1dfb8' },
  { id: 'blackink', name: 'Black Ink', type: 'Linear', color: '#2b2b33' },
  { id: 'redink', name: 'Red Ink', type: 'Linear', color: '#d9434e' },
  { id: 'turquoise', name: 'Tealios', type: 'Linear', color: '#35c4bd' },
  { id: 'alpaca', name: 'Alpaca', type: 'Linear', color: '#f5a9bd' },
  { id: 'mxblack', name: 'MX Black', type: 'Linear', color: '#17171a' },
  { id: 'holypanda', name: 'Holy Panda', type: 'Tactile', color: '#f08a3c' },
  { id: 'topre', name: 'Topre', type: 'Tactile', color: '#9a9aa5' },
  { id: 'mxbrown', name: 'MX Brown', type: 'Tactile', color: '#8a5a3b' },
  { id: 'mxblue', name: 'MX Blue', type: 'Clicky', color: '#3478e5' },
  { id: 'boxnavy', name: 'Box Navy', type: 'Clicky', color: '#1f3a78' },
  { id: 'buckling', name: 'Buckling Spring', type: 'Clicky', color: '#b9bec7' },
  { id: 'bluealps', name: 'Blue Alps', type: 'Clicky', color: '#6fb6e8' },
];

const DEFAULTS = {
  enabled: true,
  sound: 'holypanda',
  volume: 0.7,
  pitch: 0, // semitones
  tone: 0, // -1 warm .. +1 bright
  room: 0, // reverb amount
  humanize: true,
  spatial: true,
  keyUp: true,
  repeat: false,
  mouse: false,
  quietWhileMedia: false, // stay silent while other apps play sound
  launchAtLogin: false,
};

const RANGES = {
  volume: [0, 1],
  pitch: [-12, 12],
  tone: [-1, 1],
  room: [0, 1],
};

// Accept only known keys with sensible values (disk file and window messages).
function sanitize(input) {
  const out = {};
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    const value = input[key];
    if (typeof value !== typeof fallback) out[key] = fallback;
    else if (RANGES[key]) {
      const [lo, hi] = RANGES[key];
      out[key] = Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;
    } else out[key] = value;
  }
  if (!SOUNDS.some((s) => s.id === out.sound)) out.sound = DEFAULTS.sound;
  return out;
}

module.exports = { SOUNDS, DEFAULTS, sanitize };
