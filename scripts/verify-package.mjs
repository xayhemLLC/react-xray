import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const require = createRequire(import.meta.url);
const reactPackageRoot = dirname(require.resolve('react'));
const reactDOMPackageRoot = dirname(require.resolve('react-dom'));
const temp = await mkdtemp(join(tmpdir(), 'react-xray-consumer-'));
const consumer = join(temp, 'consumer');
const cache = join(temp, 'npm-cache');

function run(command, args, cwd = root) {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, npm_config_cache: cache },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

try {
  const packed = JSON.parse(
    run('npm', [
      'pack',
      '--ignore-scripts',
      '--silent',
      '--json',
      '--pack-destination',
      temp,
    ]),
  );
  assert.equal(packed.length, 1);
  const tarball = join(temp, packed[0].filename);
  await mkdir(consumer);
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({ private: true, type: 'module' }),
  );
  run(
    'npm',
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', tarball],
    consumer,
  );

  await writeFile(
    join(consumer, 'esm.mjs'),
    "import assert from 'node:assert/strict'; import { xray } from '@0xhex/react-xray'; assert.equal(typeof xray, 'function');\n",
  );
  await writeFile(
    join(consumer, 'cjs.cjs'),
    "const assert = require('node:assert/strict'); const { xray } = require('@0xhex/react-xray'); assert.equal(typeof xray, 'function');\n",
  );
  run(process.execPath, ['esm.mjs'], consumer);
  run(process.execPath, ['cjs.cjs'], consumer);

  const installed = join(consumer, 'node_modules/@0xhex/react-xray');
  for (const path of [
    'dist/index.js',
    'dist/index.cjs',
    'dist/index.d.ts',
    'dist/index.iife.js',
    'README.md',
    'LICENSE',
    'CHANGELOG.md',
  ]) {
    const exists = await readFile(join(installed, path)).then(
      () => true,
      () => false,
    );
    assert.equal(exists, true, `packed file ${path}`);
  }

  const react = await readFile(
    resolve(reactPackageRoot, 'umd/react.development.js'),
    'utf8',
  );
  const reactDOM = await readFile(
    resolve(reactDOMPackageRoot, 'umd/react-dom.development.js'),
    'utf8',
  );
  const iife = await readFile(join(installed, 'dist/index.iife.js'), 'utf8');
  const browser = await chromium.launch({
    headless: true,
    // Unset: Playwright uses its own pinned browser.
    executablePath: process.env.REACT_XRAY_CHROMIUM || undefined,
  });
  try {
    const page = await browser.newPage();
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: react });
    await page.addScriptTag({ content: reactDOM });
    await page.evaluate(() => {
      function PackageConsumer() {
        const [ready] = React.useState(true);
        return React.createElement(
          'strong',
          { id: 'ready' },
          ready ? 'ready' : 'not ready',
        );
      }
      ReactDOM.createRoot(document.querySelector('#root')).render(
        React.createElement(PackageConsumer),
      );
    });
    await page.waitForSelector('#ready');
    await page.addScriptTag({ content: iife });
    const result = await page.evaluate(() => {
      const instance = ReactXRay.xray({ global: false });
      return {
        roots: instance.roots().length,
        found: instance.findOne('PackageConsumer')?.name,
      };
    });
    assert.deepEqual(result, { roots: 1, found: 'PackageConsumer' });
  } finally {
    await browser.close();
  }

  console.log(JSON.stringify({
    ok: true,
    tarball: packed[0].filename,
    files: packed[0].entryCount,
    esm: true,
    cjs: true,
    iife: true,
  }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
