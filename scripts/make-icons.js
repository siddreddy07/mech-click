'use strict';
// Draws Tumble, the yellow M, and saves the app, dock, tray and installer pictures: `npm run icons`.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const INK = '#4a1630';
const BODY = 'M196 720V292c0-92 108-130 170-62l146 160 146-160c62-68 170-30 170 62v428c0 46-34 78-78 78H274c-44 0-78-32-78-78z';

// mood "on" is awake and surprised, "off" is asleep. `big` enlarges the face for tiny sizes.
function face(mood, big) {
  const eyes = mood === 'off'
    ? `<path d="M-130 0q42 36 84 0M46 0q42 36 84 0" stroke="${INK}" stroke-width="${big ? 40 : 22}" stroke-linecap="round" fill="none"/>
       <ellipse cx="0" cy="72" rx="22" ry="18" fill="${INK}"/>`
    : `<ellipse cx="-88" cy="0" rx="${big ? 46 : 34}" ry="${big ? 56 : 42}" fill="${INK}"/>
       <ellipse cx="88" cy="0" rx="${big ? 46 : 34}" ry="${big ? 56 : 42}" fill="${INK}"/>
       <circle cx="-76" cy="-15" r="${big ? 18 : 13}" fill="#fff"/><circle cx="100" cy="-15" r="${big ? 18 : 13}" fill="#fff"/>
       <ellipse cx="0" cy="${big ? 92 : 72}" rx="${big ? 36 : 28}" ry="${big ? 44 : 36}" fill="${INK}"/>`;
  return `<g transform="translate(512 ${big ? 560 : 590}) scale(${big ? 1.3 : 1.12})">
    <ellipse cx="-165" cy="55" rx="50" ry="30" fill="#ff6f6f" opacity=".5"/>
    <ellipse cx="165" cy="55" rx="50" ry="30" fill="#ff6f6f" opacity=".5"/>${eyes}</g>`;
}

const shine = '<path d="M262 300c4-30 26-42 48-30" stroke="#fff7c9" stroke-width="36" stroke-linecap="round" fill="none"/>';

// background: the pink tile used for the app and dock icon. Without it the M stands alone for the tray.
function svg(mood, { background }) {
  const off = mood === 'off';
  const fill = off ? '#e4d6dc' : '#ffe066';
  if (!background) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 150 724 724">
      <path d="${BODY}" fill="${fill}" stroke="${INK}" stroke-width="40" stroke-linejoin="round"/>${face(mood, true)}</svg>`;
  }
  const sparks = off
    ? '<path d="M178 176h96l-96 96h96M330 104h62l-62 62h62" stroke="#fff4f7" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    : '<path d="M130 190l70 70M104 330h82M270 130v80" stroke="#fff4f7" stroke-width="34" stroke-linecap="round"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <rect x="32" y="32" width="960" height="960" rx="230" fill="${off ? '#a98493' : '#ff4f81'}"/>
    <rect x="150" y="826" width="724" height="64" rx="32" fill="${off ? '#5d3a49' : '#8a1f44'}"/>
    <g ${off ? '' : 'transform="rotate(-12 512 480)"'}><path d="${BODY}" fill="${fill}"/>${shine}${face(mood, false)}</g>${sparks}
  </svg>`;
}

const text = (x, y, size, value, extra = '') =>
  `<text x="${x}" y="${y}" font-family="Segoe UI, -apple-system, sans-serif" font-size="${size}"
    text-anchor="middle" fill="${INK}" ${extra}>${value}</text>`;

// The M placed inside a larger picture.
const mascot = (mood, x, y, size) =>
  svg(mood, { background: false }).replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);

const picture = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

// A small letter tile, as on the website.
const tile = (x, y, size, turn, colour, letter) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  <rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="${size * 0.3}" fill="${colour}" stroke="${INK}" stroke-width="1.5"/>
  ${text(0, size * 0.22, size * 0.62, letter, 'font-weight="700"')}</g>`;

// The tall picture beside the first and last page of the Windows installer.
function sidebar(mood, line) {
  const tiles = ['T', 'H', 'O', 'C', 'K'].map((letter, i) => tile(23 + i * 29.5, 289 + (i % 2) * 3, 26,
    [-12, 6, -5, 12, -8][i], ['#ffe066', '#2ec4a6', '#fff4f7', '#ffb8ca', '#ffe066'][i], letter)).join('');
  return picture(164, 314, `<rect width="164" height="314" fill="${mood === 'on' ? '#ff4f81' : '#e8c3d0'}"/>
    <rect x="10" y="194" width="144" height="66" rx="14" fill="#fff4f7"/>
    ${mascot(mood, 22, 56, 120)}${text(82, 224, 20, 'Mech Click', 'font-weight="700"')}${text(82, 246, 11, line)}${tiles}`);
}

// The strip at the top of the installer's progress page.
const header = () => picture(150, 57, `<rect width="150" height="57" fill="#fff4f7"/>${mascot('on', 96, 4, 49)}`);

// The window of the Mac disk image: drag the M onto Applications.
const diskImage = (scale) => picture(540, 380, `<rect width="540" height="380" fill="#fff4f7"/>
  ${text(270, 62, 24, 'Drag Mech Click into Applications', 'font-weight="700"')}
  ${text(270, 90, 13, 'Then open it from there')}
  <path d="M232 190h72m-18-18 20 18-20 18" fill="none" stroke="#ff4f81" stroke-width="10"
    stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="40" y="282" width="460" height="70" rx="18" fill="#ffe066" stroke="${INK}" stroke-width="2"/>
  ${text(270, 312, 12, 'macOS will not open it the first time?', 'font-weight="700"')}
  ${text(270, 334, 12, 'System Settings, Privacy &amp; Security, then Open Anyway.')}`)
  .replace('width="540" height="380"', `width="${540 * scale}" height="${380 * scale}"`);

// The Windows installer only reads 24-bit bitmaps.
function bitmap(rgba, width, height) {
  const row = Math.ceil((width * 3) / 4) * 4;
  const out = Buffer.alloc(54 + row * height);
  out.write('BM');
  out.writeUInt32LE(out.length, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(width, 18);
  out.writeInt32LE(height, 22); // positive: rows run bottom to top
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(row * height, 34);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = 54 + (height - 1 - y) * row + x * 3;
      out[to] = rgba[from + 2];
      out[to + 1] = rgba[from + 1];
      out[to + 2] = rgba[from];
    }
  }
  return out;
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('data:text/html,<meta charset="utf-8">');
  // Draws an SVG and returns it as PNG bytes, or as raw pixels.
  const render = (source, width, height, raw = false) => {
    const url = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
    return win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = ${width};
        c.height = ${height};
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, ${width}, ${height});
        resolve(${raw}
          ? Array.from(g.getImageData(0, 0, ${width}, ${height}).data)
          : c.toDataURL('image/png').split(',')[1]);
      };
      img.onerror = () => reject(new Error('SVG failed to load'));
      img.src = ${JSON.stringify(url)};
    })`);
  };
  const save = (file, data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  };
  const png = async (source, width, height, file) =>
    save(file, Buffer.from(await render(source, width, height), 'base64'));
  const draw = (source, size, file) => png(source, size, size, file);
  const built = (name) => path.join(root, 'build', name);

  for (const mood of ['on', 'off']) {
    await draw(svg(mood, { background: true }), 512, path.join(root, 'assets', `icon-${mood}.png`));
  }
  for (const mood of ['on', 'off']) {
    const source = svg(mood, { background: false });
    // macOS menu bar is 18 pt; Windows picks the @2x file on scaled displays.
    await draw(source, 18, path.join(root, 'assets', `tray-${mood}.png`));
    await draw(source, 36, path.join(root, 'assets', `tray-${mood}@2x.png`));
  }
  await draw(svg('on', { background: true }), 1024, path.join(root, 'build', 'icon.png'));
  for (const [name, source, width, height] of [
    ['installerSidebar.bmp', sidebar('on', 'Every key goes thock'), 164, 314],
    ['uninstallerSidebar.bmp', sidebar('off', 'See you soon'), 164, 314],
    ['installerHeader.bmp', header(), 150, 57],
  ]) save(built(name), bitmap(await render(source, width, height, true), width, height));
  await png(diskImage(1), 540, 380, built('background.png'));
  await png(diskImage(2), 1080, 760, built('background@2x.png'));
  console.log('Icons and installer pictures written to assets/ and build/');
  app.quit();
});
