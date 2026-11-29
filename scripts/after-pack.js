'use strict';
// There is no Apple Developer certificate. Releases are signed with the project's own
// certificate (scripts/make-mac-cert.sh) so permissions survive updates, and builds without
// it are signed ad hoc. With no valid signature, Apple silicon Macs call the app damaged.
const { execFileSync } = require('child_process');
const path = require('path');

module.exports = async (context) => {
  if (context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const identity = process.env.MAC_SIGN_IDENTITY || '-';
  const codesign = (...args) => execFileSync('codesign', args, { stdio: 'inherit' });
  const sign = (...args) => codesign('--force', '--sign', identity, '--timestamp=none', ...args);
  // --deep does not reach programs in Resources, so sign the audio helper first.
  sign(path.join(appPath, 'Contents', 'Resources', 'mech-audio'));
  sign('--deep', appPath);
  codesign('--verify', '--deep', '--strict', appPath); // a broken signature must fail the build
};
