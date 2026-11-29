'use strict';
// Draws the keycap mascot and saves the app, dock and tray icons: `npm run icons`.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const INK = '#3b2f63';

function face(mood) {
  const stroke = `stroke="${INK}" stroke-width="22" stroke-linecap="round" fill="none"`;
  const blush = '<ellipse cx="330" cy="520" rx="48" ry="28" fill="#ff8fb4" opacity=".75"/>'
    + '<ellipse cx="694" cy="520" rx="48" ry="28" fill="#ff8fb4" opacity=".75"/>';
  if (mood === 'off') {
    return `${blush}<path d="M360 450q42 36 84 0M580 450q42 36 84 0" ${stroke}/>
      <circle cx="512" cy="545" r="22" fill="${INK}"/>`;
  }
  return `${blush}<g fill="${INK}"><ellipse cx="402" cy="445" rx="36" ry="46"/><ellipse cx="622" cy="445" rx="36" ry="46"/></g>
    <g fill="#fff"><circle cx="415" cy="428" r="14"/><circle cx="635" cy="428" r="14"/></g>
    <path d="M466 525q46 52 92 0" ${stroke}/>`;
}

// background: the rounded lilac tile used for the app and dock icon.
function svg(mood, { background }) {
  const off = mood === 'off';
  const top = off ? '#e6e1f2' : '#e4fb85';
  const side = off ? '#b3aacb' : '#a8cb3c';
  const view = background ? '0 0 1024 1024' : '150 150 724 724';
  const zzz = off
    ? `<g stroke="${background ? '#fff' : '#6f5bb5'}" stroke-width="26" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M690 180h90l-90 90h90"/><path d="M820 100h55l-55 55h55"/></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">
    ${background ? `<rect x="64" y="64" width="896" height="896" rx="210" fill="${off ? '#9d93bd' : '#c9b8fa'}"/>
    <ellipse cx="512" cy="830" rx="320" ry="42" fill="${INK}" opacity=".18"/>` : ''}
    <g>
      <rect x="196" y="236" width="632" height="590" rx="150" fill="${side}" stroke="${INK}" stroke-width="26"/>
      <rect x="238" y="262" width="548" height="456" rx="130" fill="${top}"/>
      <path d="M320 340q40-40 120-44" stroke="#fff" stroke-width="30" stroke-linecap="round" fill="none" opacity=".85"/>
      ${face(mood)}
    </g>${zzz}
  </svg>`;
}

const text = (x, y, size, value, extra = '') =>
  `<text x="${x}" y="${y}" font-family="Segoe UI, -apple-system, sans-serif" font-size="${size}"
    text-anchor="middle" fill="${INK}" ${extra}>${value}</text>`;

// The keycap placed inside a larger picture.
const mascot = (mood, x, y, size) => {
  let source = svg(mood, { background: false });
  // Make room above the sleeping keycap for its Zs.
  if (mood === 'off') source = source.replace('viewBox="150 150 724 724"', 'viewBox="130 70 790 790"');
  return source.replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
};

const picture = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

// The tall picture beside the first and last page of the Windows installer.
function sidebar(mood, line) {
  const dots = [[24, 36, 5], [136, 42, 7], [34, 272, 7], [142, 262, 4], [106, 290, 6], [20, 300, 3]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".7"/>`).join('');
  return picture(164, 314, `<rect width="164" height="314" fill="${mood === 'on' ? '#c9b8fa' : '#cfc8e6'}"/>${dots}
    ${mascot(mood, 22, 70, 120)}${text(82, 222, 19, 'Mech Click', 'font-weight="700"')}${text(82, 244, 11, line)}`);
}

// The strip at the top of the installer's progress page.
const header = () => picture(150, 57, `<rect width="150" height="57" fill="#fff"/>${mascot('on', 96, 4, 49)}`);

// The window of the Mac disk image: drag the keycap onto Applications.
const diskImage = (scale) => picture(540, 380, `<rect width="540" height="380" fill="#f1ecff"/>
  ${text(270, 62, 24, 'Drag Mech Click into Applications', 'font-weight="700"')}
  ${text(270, 90, 13, 'Then open it from there')}
  <path d="M232 190h72m-18-18 20 18-20 18" fill="none" stroke="#8f72f5" stroke-width="8"
    stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="40" y="282" width="460" height="70" rx="18" fill="#fff"/>
  ${text(270, 312, 12, 'macOS says the app is damaged or cannot be opened?')}
  ${text(270, 334, 12, 'The install steps on the download page fix it in one line.')}`)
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
    ['installerSidebar.bmp', sidebar('on', 'Clicky keys, cute face'), 164, 314],
    ['uninstallerSidebar.bmp', sidebar('off', 'See you soon'), 164, 314],
    ['installerHeader.bmp', header(), 150, 57],
  ]) save(built(name), bitmap(await render(source, width, height, true), width, height));
  await png(diskImage(1), 540, 380, built('background.png'));
  await png(diskImage(2), 1080, 760, built('background@2x.png'));
  console.log('Icons and installer pictures written to assets/ and build/');
  app.quit();
});
