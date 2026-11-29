'use strict';
// Turns a uiohook key code into what the sound engine needs: where the key sits
// (left to right) and which recording to use. Only the position is used, never the text.

// Rows of scan codes, left to right, as they sit on a US keyboard.
const ROWS = [
  [1, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 87, 88, 3667],
  [41, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 43],
  [58, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 28],
  [42, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54],
  [29, 3675, 56, 57, 3640, 3676, 3613, 57419, 57424, 57421],
];

const SPACE = 57;
// Keys with their own recording: Space, Enter, numpad Enter, Backspace.
const SPECIAL = new Map([[SPACE, 'SPACE'], [28, 'ENTER'], [3612, 'ENTER'], [14, 'BACKSPACE']]);

const POSITION = new Map();
const ROW = new Map();
ROWS.forEach((row, r) => {
  row.forEach((code, i) => {
    POSITION.set(code, (i / (row.length - 1)) * 2 - 1);
    ROW.set(code, Math.min(r, 4)); // recordings cover rows R0 to R4
  });
});
POSITION.set(SPACE, 0);

function describeKey(code) {
  // Keys outside the main block (arrows, numpad, navigation) sit to the right.
  const pan = POSITION.has(code) ? POSITION.get(code) : 0.85;
  const sample = SPECIAL.get(code) || `GENERIC_R${ROW.has(code) ? ROW.get(code) : 2}`;
  return { pan, sample, key: code };
}

module.exports = { describeKey };
