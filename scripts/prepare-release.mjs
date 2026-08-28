import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nextVersion = process.argv[2];

if (!/^\d+\.\d+\.\d+$/.test(nextVersion ?? '')) {
  console.error('Usage: npm run release:prepare -- <major.minor.patch>');
  process.exit(1);
}

const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const writeJson = async (path, value) => {
  await writeFile(join(root, path), `${JSON.stringify(value, null, 2)}\n`);
};

const pkg = await readJson('package.json');
const lock = await readJson('package-lock.json');
const currentVersion = pkg.version;

if (nextVersion === currentVersion) {
  console.error(`Version is already ${nextVersion}`);
  process.exit(1);
}

const currentParts = currentVersion.split('.').map(Number);
const nextParts = nextVersion.split('.').map(Number);
let comparison = 0;
for (let index = 0; index < nextParts.length; index += 1) {
  if (nextParts[index] === currentParts[index]) continue;
  comparison = nextParts[index] > currentParts[index] ? 1 : -1;
  break;
}

if (comparison !== 1) {
  console.error(`New version ${nextVersion} must be greater than ${currentVersion}`);
  process.exit(1);
}

const pinnedFiles = ['README.md', 'demo/bookmarklet.js', 'demo/userscript.js'];
const pinnedUpdates = [];
for (const path of pinnedFiles) {
  const absolutePath = join(root, path);
  const contents = await readFile(absolutePath, 'utf8');
  const updated = contents
    .replaceAll(`${pkg.name}@${currentVersion}`, `${pkg.name}@${nextVersion}`)
    .replace(`// @version      ${currentVersion}`, `// @version      ${nextVersion}`);

  if (updated === contents) {
    console.error(`${path} had no ${currentVersion} release metadata to update`);
    process.exit(1);
  }
  pinnedUpdates.push([absolutePath, updated]);
}

const changelogPath = join(root, 'CHANGELOG.md');
const changelog = await readFile(changelogPath, 'utf8');
const date = new Date().toISOString().slice(0, 10);
const releaseUrl = `https://github.com/xayhemLLC/react-xray/releases/tag/v${nextVersion}`;
const insertion = `\n## ${nextVersion} - ${date}\n\nRelease notes: [v${nextVersion}](${releaseUrl})\n`;
const marker = 'All notable changes to this project are documented here.\n';

if (!changelog.includes(marker)) {
  console.error('CHANGELOG.md is missing its insertion marker');
  process.exit(1);
}

pkg.version = nextVersion;
lock.version = nextVersion;
lock.packages[''].version = nextVersion;

await writeJson('package.json', pkg);
await writeJson('package-lock.json', lock);
for (const [path, contents] of pinnedUpdates) {
  await writeFile(path, contents);
}
await writeFile(changelogPath, changelog.replace(marker, `${marker}${insertion}`));

console.log(`Prepared ${pkg.name}@${nextVersion}.`);
console.log('Review the diff, commit and push main, then run the publish workflow.');
