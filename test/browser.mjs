import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const require = createRequire(import.meta.url);
const reactPackageRoot = dirname(require.resolve('react'));
const reactDOMPackageRoot = dirname(require.resolve('react-dom'));
const react = await readFile(
  resolve(reactPackageRoot, 'umd/react.development.js'),
  'utf8',
);
const reactDOM = await readFile(
  resolve(reactDOMPackageRoot, 'umd/react-dom.development.js'),
  'utf8',
);
const xrayBundle = await readFile(resolve(root, 'dist/index.iife.js'), 'utf8');

const browser = await chromium.launch({
  headless: true,
  // Unset: Playwright uses its own pinned browser.
  executablePath: process.env.REACT_XRAY_CHROMIUM || undefined,
});
try {
  const page = await browser.newPage();
  await page.setContent('<main><div id="root"></div></main>');
  await page.addScriptTag({ content: react });
  await page.addScriptTag({ content: reactDOM });
  await page.evaluate(() => {
    function Counter() {
      const [count, setCount] = React.useState(2);
      return React.createElement(
        'button',
        { id: 'count', onClick: () => setCount((value) => value + 1) },
        `Count: ${count}`,
      );
    }
    function DemoApp() {
      return React.createElement(
        'section',
        null,
        React.createElement('h1', null, 'Demo'),
        React.createElement(Counter),
      );
    }
    ReactDOM.createRoot(document.querySelector('#root')).render(
      React.createElement(DemoApp),
    );
  });
  await page.waitForSelector('#count');

  // Inject only after React has rendered: this is react-xray's defining contract.
  await page.addScriptTag({ content: xrayBundle });
  const inspection = await page.evaluate(() => {
    const instance = ReactXRay.xray({ global: '__XRAY__' });
    const counter = instance.findOne('Counter');
    const inspected = instance.inspect(document.querySelector('#count'));
    window.__TEST_XRAY__ = instance;
    window.__TEST_COUNTER__ = counter;
    return {
      roots: instance.roots().length,
      names: instance.find(/./).map((component) => component.name),
      counterName: counter?.name ?? null,
      counterState: counter ? instance.stateAt(counter.fiber, 0) : null,
      inspectedName: inspected?.name ?? null,
    };
  });
  assert.equal(inspection.roots, 1, 'discovers one root after React has rendered');
  assert.deepEqual(inspection.names, ['DemoApp', 'Counter']);
  assert.equal(inspection.counterName, 'Counter');
  assert.equal(inspection.counterState, 2);
  assert.equal(inspection.inspectedName, 'Counter');

  await page.evaluate(() => {
    window.__TEST_XRAY__.setState(window.__TEST_COUNTER__.fiber, 0, 7);
  });
  await page.waitForFunction(
    () => document.querySelector('#count')?.textContent === 'Count: 7',
  );

  const presentation = await page.evaluate(() => {
    const instance = window.__TEST_XRAY__;
    const counter = instance.findOne('Counter');
    const treeLines = [];
    const originalLog = console.log;
    const originalGroup = console.group;
    const originalGroupEnd = console.groupEnd;
    console.log = (...values) => treeLines.push(values.map(String).join(' '));
    console.group = (...values) => treeLines.push(values.map(String).join(' '));
    console.groupEnd = () => {};
    instance.tree();
    console.log = originalLog;
    console.group = originalGroup;
    console.groupEnd = originalGroupEnd;

    instance.highlight(counter.fiber);
    const overlaysBefore = document.querySelectorAll('[data-xray-overlay]').length;
    instance.unhighlight();
    const overlaysAfter = document.querySelectorAll('[data-xray-overlay]').length;

    let intercepted = 0;
    const unsubscribe = instance.intercept('click', () => {
      intercepted += 1;
      return false;
    });
    document.querySelector('#count').click();
    unsubscribe();

    return { treeLines, overlaysBefore, overlaysAfter, intercepted };
  });
  assert(presentation.treeLines.some((line) => line.includes('Counter')));
  assert.equal(presentation.overlaysBefore, 1);
  assert.equal(presentation.overlaysAfter, 0);
  assert.equal(presentation.intercepted, 1);
  await page.waitForTimeout(50);
  assert.equal(
    await page.textContent('#count'),
    'Count: 7',
    'blocked click does not update state',
  );

  const cleanup = await page.evaluate(() => {
    window.__TEST_XRAY__.destroy();
    return {
      globalPresent: '__XRAY__' in window,
      overlayCount: document.querySelectorAll('[data-xray-overlay]').length,
    };
  });
  assert.equal(cleanup.globalPresent, false);
  assert.equal(cleanup.overlayCount, 0);

  console.log(JSON.stringify({
    ok: true,
    react: await page.evaluate(() => React.version),
    roots: inspection.roots,
    components: inspection.names,
    stateTransition: [2, 7],
    inspected: inspection.inspectedName,
  }));
} finally {
  await browser.close();
}
