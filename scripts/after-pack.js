'use strict';
// There is no Apple Developer certificate, so sign the Mac app ad hoc.
// Without any signature, Apple silicon Macs report the app as damaged.
const { execFileSync } = require('child_process');
const path = require('path');

module.exports = async (context) => {
  if (context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
