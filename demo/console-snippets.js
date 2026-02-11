// ==========================================================================
// react-xray Console Snippets
// Target: https://serene-frangipane-7fd25b.netlify.app/
//
// Paste each snippet into the browser console one at a time.
// ==========================================================================

// --- Snippet 1: Load react-xray and initialize ---
// Paste the contents of dist/index.iife.js first, then:
const x = ReactXRay.xray({ verbose: true });

// --- Snippet 2: Print the component tree ---
x.tree();

// --- Snippet 3: Find all components ---
x.find(/./).forEach(c => {
  console.log(`${c.name} — props:`, c.props, 'hooks:', c.hooks.length);
});

// --- Snippet 4: Find a specific component and read its state ---
const target = x.find(/./)[0]; // adjust name as needed
if (target) {
  console.log('Component:', target.name);
  console.log('Props:', target.props);
  console.log('Hooks:', target.hooks);
  target.hooks
    .filter(h => h.type === 'useState')
    .forEach(h => console.log(`  state[${h.index}]:`, h.value));
}

// --- Snippet 5: Modify state ---
// Find a component with useState and change its value:
const stateful = x.find(/./).find(c =>
  c.hooks.some(h => h.type === 'useState')
);
if (stateful) {
  console.log(`Modifying ${stateful.name} state[0] from`, x.stateAt(stateful.fiber, 0));
  x.setState(stateful.fiber, 0, 'xray was here!');
}

// --- Snippet 6: Watch all renders ---
const unsub = x.onRender((event) => {
  console.log(`[${event.phase}] ${event.name}`);
});
// Run `unsub()` to stop watching

// --- Snippet 7: Intercept clicks ---
const unclick = x.intercept('click', (e) => {
  console.log('Click intercepted:', e.target.tagName, e.target.textContent?.slice(0, 50));
});
// Run `unclick()` to stop intercepting

// --- Snippet 8: Highlight all components ---
x.find(/./).forEach(c => {
  if (c.element) {
    x.highlight(c.fiber, `hsla(${Math.random() * 360}, 70%, 60%, 0.3)`);
  }
});
// Run `x.unhighlight()` to clear

// --- Snippet 9: Interactive element picker ---
document.addEventListener('click', function pick(e) {
  e.preventDefault();
  e.stopPropagation();
  const info = x.inspect(e.target);
  if (info) {
    console.log('Component:', info.name);
    console.log('Props:', info.props);
    console.log('Hooks:', info.hooks);
    x.highlight(info.fiber, 'rgba(255, 100, 100, 0.4)');
  } else {
    console.log('No React component found for', e.target);
  }
  document.removeEventListener('click', pick, true);
}, true);
console.log('Click any element to inspect it...');

// --- Snippet 10: Cleanup ---
x.destroy();
