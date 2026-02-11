# react-xray

Inspect and manipulate any React app from the browser console. Paste it in and go — no pre-load setup, no browser extension, no build step.

```js
// Paste into any page running React:
const x = ReactXRay.xray({ verbose: true });
x.tree();
```

## Why?

Existing tools like React DevTools require a browser extension. Libraries like [bippy](https://github.com/nickytonline/bippy) need to load *before* React. **react-xray works after React has already rendered** — paste the IIFE into the console and start inspecting.

## Quick Start

### Console (one-liner)

```js
fetch('https://unpkg.com/react-xray/dist/index.iife.js').then(r=>r.text()).then(eval);const x=ReactXRay.xray({verbose:true});
```

### CDN Script Tag

```html
<script src="https://unpkg.com/react-xray/dist/index.iife.js"></script>
<script>
  const x = ReactXRay.xray({ verbose: true });
</script>
```

### npm

```bash
npm install react-xray
```

```js
import { xray } from 'react-xray';
const x = xray({ verbose: true });
```

### Bookmarklet

See `demo/bookmarklet.js` — drag it to your bookmarks bar and click on any React page.

## API Reference

### `xray(options?)`

Initialize react-xray. Returns an `XRayInstance`.

| Option    | Type              | Default      | Description                              |
|-----------|-------------------|--------------|------------------------------------------|
| `global`  | `string \| false` | `'__XRAY__'` | Attach instance to `window[global]`     |
| `verbose` | `boolean`         | `false`       | Log lifecycle events to console         |

### Finding Components

```js
x.find('Counter')         // all components named "Counter"
x.find(/^App/)            // regex matching
x.findOne('TodoItem')     // first match or null
```

Returns `ComponentInfo` objects:

```ts
interface ComponentInfo {
  name: string;
  fiber: Fiber;
  props: Record<string, any>;
  hooks: HookInfo[];
  element: Element | null;
  key: string | null;
  children: string[];
}
```

### Inspecting Elements

```js
// Click an element in Elements panel, then:
x.inspectSelected()

// Or pass a DOM element directly:
x.inspect(document.querySelector('.my-component'))
```

### Reading State

```js
const counter = x.findOne('Counter');
x.hooks(counter.fiber)           // all hooks
x.props(counter.fiber)           // current props
x.stateAt(counter.fiber, 0)     // first useState value
```

`HookInfo` shape:

```ts
interface HookInfo {
  index: number;
  type: HookType;     // 'useState' | 'useEffect' | 'useRef' | ...
  value: any;
  dispatch?: Function; // present for useState/useReducer
}
```

### Modifying State

```js
const counter = x.findOne('Counter');

// Set the first useState to 42:
x.setState(counter.fiber, 0, 42);

// Override props:
x.setProps(counter.fiber, { label: 'Modified!' });
```

### Watching Renders

```js
// Watch all renders:
const unsub = x.onRender((event) => {
  console.log(`${event.name} ${event.phase}d`);
});

// Watch specific component:
x.onRender('Counter', (event) => {
  console.log('Counter rendered!', event.phase);
});

// Stop watching:
unsub();
```

### Intercepting Events

```js
// Log all clicks:
x.intercept('click', (e) => {
  console.log('Click intercepted:', e.target);
});

// Block all clicks:
x.intercept('click', (e) => {
  console.log('Blocked click on', e.target);
  return false; // stops propagation
});
```

### Component Tree

```js
x.tree()      // print full tree
x.tree(3)     // max depth of 3
```

### Visual Highlighting

```js
const counter = x.findOne('Counter');
x.highlight(counter.fiber);                    // default blue
x.highlight(counter.fiber, 'rgba(255,0,0,0.3)'); // custom color
x.unhighlight();                               // remove all
```

### Fiber Roots

```js
x.roots()  // array of root fibers
```

### Cleanup

```js
x.destroy()  // remove all listeners, overlays, global reference
```

## Recipes

### 1. Explore an unfamiliar React app

```js
const x = ReactXRay.xray({ verbose: true });
x.tree();
x.find(/./).forEach(c => console.log(c.name, c.props));
```

### 2. Find and modify a counter

```js
const c = x.findOne('Counter');
console.log('Current value:', x.stateAt(c.fiber, 0));
x.setState(c.fiber, 0, 999);
```

### 3. Monitor re-renders in real time

```js
x.onRender((e) => {
  console.log(`[${e.phase}] ${e.name}`, e.fiber.memoizedProps);
});
```

### 4. Intercept and log form submissions

```js
x.intercept('submit', (e) => {
  const form = e.target;
  const data = new FormData(form);
  console.table(Object.fromEntries(data));
  return false; // prevent submission
});
```

### 5. Highlight all instances of a component

```js
x.find('Button').forEach(b => x.highlight(b.fiber, 'rgba(255,165,0,0.4)'));
// Later: x.unhighlight()
```

### 6. Interactive element picker

```js
document.addEventListener('click', function pick(e) {
  e.preventDefault();
  e.stopPropagation();
  const info = x.inspect(e.target);
  if (info) {
    console.log(info.name, info.props, info.hooks);
    x.highlight(info.fiber);
  }
  document.removeEventListener('click', pick, true);
}, true);
```

### 7. Dump all state in the app

```js
x.find(/./).forEach(c => {
  const stateHooks = c.hooks.filter(h => h.type === 'useState');
  if (stateHooks.length > 0) {
    console.group(c.name);
    stateHooks.forEach(h => console.log(`  state[${h.index}]:`, h.value));
    console.groupEnd();
  }
});
```

## How It Works

react-xray uses three React internals techniques:

### 1. DOM → Fiber Bridge

React stamps every host DOM node with a `__reactFiber$<hash>` property pointing to its fiber node. We discover this key once and cache it, giving us instant fiber access from any DOM element.

### 2. DevTools Global Hook

React looks for `window.__REACT_DEVTOOLS_GLOBAL_HOOK__` on load and calls `hook.inject(renderer)` + `hook.onCommitFiberRoot(...)` on every commit. If the hook already exists (DevTools extension), we wrap it. If not, we create one and discover existing roots from the DOM.

### 3. Fiber Tree Traversal

React's fiber tree is a linked list: each fiber has `child` (first child), `sibling` (next peer), and `return` (parent). Walking this structure gives us the full component hierarchy with props, hooks state (`memoizedState` linked list), and DOM references.

## Compatibility

| React Version | Support |
|---------------|---------|
| 18.x          | Full    |
| 17.x          | Full    |
| 16.8+ (hooks) | Partial (no concurrent features) |
| < 16.8        | Not supported |

## Limitations

- **Production builds**: Hook type detection falls back to heuristics (no `_debugHookTypes`). Types may be reported as `unknown`.
- **State mutation**: `setState` works best when React DevTools is installed (uses `overrideHookState`). Without it, falls back to direct `dispatch` which doesn't support all edge cases.
- **Minified names**: Production builds minify component names. Use regex patterns or inspect from DOM elements instead.
- **Server components**: React Server Components don't have client-side fibers.
- **Strict mode**: Double-rendering in dev mode may cause duplicate render events.

## License

MIT
