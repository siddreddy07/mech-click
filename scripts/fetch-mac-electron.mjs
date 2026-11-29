// Downloads the official macOS Electron builds (checksum verified) and prints their paths.
import { downloadArtifact } from '@electron/get';
import { createRequire } from 'node:module';

const { version } = createRequire(import.meta.url)('electron/package.json');
for (const arch of ['arm64', 'x64']) {
  console.log(`${arch}\t${await downloadArtifact({ version, platform: 'darwin', arch, artifactName: 'electron' })}`);
}
