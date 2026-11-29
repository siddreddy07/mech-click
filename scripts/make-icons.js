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
  if (mood === 'press') {
    return `${blush}<path d="M365 420l72 36-72 36M659 420l-72 36 72 36" ${stroke} stroke-linejoin="round"/>
      <path d="M462 520q50 80 100 0z" fill="${INK}" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/>`;
  }
  return `${blush}<g fill="${INK}"><ellipse cx="402" cy="445" rx="36" ry="46"/><ellipse cx="622" cy="445" rx="36" ry="46"/></g>
    <g fill="#fff"><circle cx="415" cy="428" r="14"/><circle cx="635" cy="428" r="14"/></g>
    <path d="M466 525q46 52 92 0" ${stroke}/>`;
}

// background: the rounded lilac tile used for the app and dock icon.
function svg(mood, { background }) {
  const off = mood === 'off';
  const dy = mood === 'press' ? 45 : 0;
  const top = off ? '#e6e1f2' : '#e4fb85';
  const side = off ? '#b3aacb' : '#a8cb3c';
  const view = background ? '0 0 1024 1024' : '150 150 724 724';
  const zzz = off
    ? `<g stroke="${background ? '#fff' : '#6f5bb5'}" stroke-width="26" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M690 180h90l-90 90h90"/><path d="M820 100h55l-55 55h55"/></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">
    ${background ? `<rect x="64" y="64" width="896" height="896" rx="210" fill="${off ? '#9d93bd' : '#c9b8fa'}"/>
    <ellipse cx="512" cy="830" rx="320" ry="42" fill="${INK}" opacity=".18"/>` : ''}
    <g transform="translate(0 ${dy})">
      <rect x="196" y="${236}" width="632" height="${590 - dy}" rx="150" fill="${side}" stroke="${INK}" stroke-width="26"/>
      <rect x="238" y="262" width="548" height="456" rx="130" fill="${top}"/>
      <path d="M320 340q40-40 120-44" stroke="#fff" stroke-width="30" stroke-linecap="round" fill="none" opacity=".85"/>
      ${face(mood)}
    </g>${zzz}
  </svg>`;
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('data:text/html,<meta charset="utf-8">');
  const draw = async (source, size, file) => {
    const url = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
    const png = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = ${size};
        c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size});
        resolve(c.toDataURL('image/png').split(',')[1]);
      };
      img.onerror = () => reject(new Error('SVG failed to load'));
      img.src = ${JSON.stringify(url)};
    })`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(png, 'base64'));
  };

  for (const mood of ['on', 'off', 'press']) {
    await draw(svg(mood, { background: true }), 512, path.join(root, 'assets', `icon-${mood}.png`));
  }
  for (const mood of ['on', 'off']) {
    const source = svg(mood, { background: false });
    // macOS menu bar is 18 pt; Windows picks the @2x file on scaled displays.
    await draw(source, 18, path.join(root, 'assets', `tray-${mood}.png`));
    await draw(source, 36, path.join(root, 'assets', `tray-${mood}@2x.png`));
  }
  await draw(svg('on', { background: true }), 1024, path.join(root, 'build', 'icon.png'));
  console.log('Icons written to assets/ and build/');
  app.quit();
});
