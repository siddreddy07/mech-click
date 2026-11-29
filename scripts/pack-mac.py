"""Builds the Mac apps on Windows or Linux: `npm run dist:mac-zip`.

Takes the official macOS Electron zip and rewrites it entry by entry, so the
symlinks and file permissions inside the app bundle survive. Needs app.asar from
a previous electron-builder run (dist/win-unpacked). The result is not signed;
on a Mac, `npm run dist:mac` produces signed .dmg files instead.
"""
import hashlib, io, json, plistlib, struct, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PKG = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))
NAME, VERSION, APP_ID = PKG['productName'], PKG['version'], PKG['build']['appId']
RESOURCES = ROOT / 'dist' / 'win-unpacked' / 'resources'
APP = f'{NAME}.app'


def icns():
    chunks = b''
    for kind, file in ((b'ic09', ROOT / 'assets' / 'icon-on.png'), (b'ic10', ROOT / 'build' / 'icon.png')):
        png = file.read_bytes()
        chunks += kind + struct.pack('>I', len(png) + 8) + png
    return b'icns' + struct.pack('>I', len(chunks) + 8) + chunks


def asar_header_hash(data):
    length = struct.unpack('<I', data[12:16])[0]
    return hashlib.sha256(data[16:16 + length]).hexdigest()


def rename(path):
    """Electron.app/... -> Mech Click.app/..., including executables and helpers."""
    parts = path.split('/')
    if parts[0] != 'Electron.app':
        return path
    parts[0] = APP
    if parts[1:3] == ['Contents', 'MacOS'] and len(parts) > 3 and parts[3] == 'Electron':
        parts[3] = NAME
    if parts[1:3] == ['Contents', 'Frameworks'] and len(parts) > 3 and parts[3].startswith('Electron Helper'):
        parts[3:] = [p.replace('Electron Helper', f'{NAME} Helper') for p in parts[3:]]
    return '/'.join(parts)


def edit_plist(path, data, asar_hash):
    info = plistlib.loads(data)
    if path == f'{APP}/Contents/Info.plist':
        info.update(
            CFBundleName=NAME, CFBundleDisplayName=NAME, CFBundleExecutable=NAME,
            CFBundleIdentifier=APP_ID, CFBundleIconFile='icon.icns',
            CFBundleShortVersionString=VERSION, CFBundleVersion=VERSION,
            LSApplicationCategoryType=PKG['build']['mac']['category'],
            ElectronAsarIntegrity={'Resources/app.asar': {'algorithm': 'SHA256', 'hash': asar_hash}},
        )
    else:
        helper = path.split('/')[3].removesuffix('.app')  # e.g. Mech Click Helper (GPU)
        kind = ''.join(c for c in helper.removeprefix(f'{NAME} Helper') if c.isalpha())
        info.update(CFBundleName=helper, CFBundleDisplayName=helper, CFBundleExecutable=helper,
                    CFBundleIdentifier=f'{APP_ID}.helper' + (f'.{kind}' if kind else ''))
    return plistlib.dumps(info)


def entry(name, mode=0o100644):
    info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
    info.create_system = 3  # Unix, so macOS honours the permissions
    info.external_attr = mode << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    return info


def build(arch, source):
    asar = (RESOURCES / 'app.asar').read_bytes()
    target = ROOT / 'dist' / f'MechClick-{VERSION}-mac-{arch}.zip'
    with zipfile.ZipFile(source) as src, zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as out:
        for old in src.infolist():
            # Ship only the app bundle, without Electron's demo app and icon.
            if not old.filename.startswith('Electron.app/'):
                continue
            if old.filename.endswith(('default_app.asar', 'Resources/electron.icns')):
                continue
            name = rename(old.filename)
            data = src.read(old)
            parts = name.split('/')
            is_app_plist = name == f'{APP}/Contents/Info.plist'
            is_helper_plist = (len(parts) == 6 and parts[2] == 'Frameworks'
                               and parts[3].startswith(f'{NAME} Helper') and parts[5] == 'Info.plist')
            if is_app_plist or is_helper_plist:
                data = edit_plist(name, data, asar_header_hash(asar))
            new = entry(name)
            new.external_attr = old.external_attr  # keeps symlinks and executable bits
            if old.is_dir():
                new.compress_type = zipfile.ZIP_STORED
            out.writestr(new, data)

        res = f'{APP}/Contents/Resources'
        out.writestr(entry(f'{res}/icon.icns'), icns())
        out.writestr(entry(f'{res}/app.asar'), asar)
        unpacked = RESOURCES / 'app.asar.unpacked'
        for file in sorted(unpacked.rglob('*')):
            relative = file.relative_to(unpacked).as_posix()
            # Leave out native binaries meant for other systems.
            if file.is_file() and not ('/prebuilds/' in relative and f'/darwin-{arch}/' not in relative):
                out.writestr(entry(f'{res}/app.asar.unpacked/{relative}', 0o100755), file.read_bytes())
    print(f'{target}  ({target.stat().st_size / 1e6:.0f} MB)')


listing = subprocess.run(['node', str(ROOT / 'scripts' / 'fetch-mac-electron.mjs')],
                         check=True, capture_output=True, text=True).stdout
for line in listing.splitlines():
    if '\t' in line:
        build(*line.split('\t'))
