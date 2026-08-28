import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const readText = async (path) => readFile(join(root, path), 'utf8');

const pkg = await readJson('package.json');
const lock = await readJson('package-lock.json');
const errors = [];

if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) {
  errors.push(`package.json version must be a stable semver, got ${pkg.version}`);
}

if (lock.version !== pkg.version || lock.packages?.['']?.version !== pkg.version) {
  errors.push('package-lock.json versions do not match package.json');
}

const pinnedPackage = `${pkg.name}@${pkg.version}`;
const pinnedFiles = ['README.md', 'demo/bookmarklet.js', 'demo/userscript.js'];

for (const path of pinnedFiles) {
  const contents = await readText(path);
  if (!contents.includes(pinnedPackage)) {
    errors.push(`${path} does not reference ${pinnedPackage}`);
  }
}

const userscript = await readText('demo/userscript.js');
if (!userscript.includes(`// @version      ${pkg.version}`)) {
  errors.push(`demo/userscript.js metadata does not declare ${pkg.version}`);
}

const changelog = await readText('CHANGELOG.md');
const heading = `## ${pkg.version} - `;
if (!changelog.includes(heading)) {
  errors.push(`CHANGELOG.md has no ${pkg.version} release heading`);
}
const releaseUrl = `https://github.com/xayhemLLC/react-xray/releases/tag/v${pkg.version}`;
if (!changelog.includes(releaseUrl)) {
  errors.push(`CHANGELOG.md does not link to ${releaseUrl}`);
}

const tag = process.env.GITHUB_REF_NAME;
if (tag?.startsWith('v') && tag !== `v${pkg.version}`) {
  errors.push(`Git tag ${tag} does not match package version v${pkg.version}`);
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

console.log(`PASS: release metadata is synchronized for ${pinnedPackage}`);
