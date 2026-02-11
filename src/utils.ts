import type { Fiber } from './types';

// ---------------------------------------------------------------------------
// Fiber key cache — React stamps DOM elements with __reactFiber$<random>
// ---------------------------------------------------------------------------

let _fiberKey: string | null = null;

/**
 * Discover the `__reactFiber$…` (or legacy `__reactInternalInstance$…`) key
 * that React attaches to every host DOM node.
 *
 * The key is randomised per renderer instance but constant for the page
 * lifetime, so we cache after first discovery.
 */
export function getFiberKey(element?: Element): string | null {
  if (_fiberKey) return _fiberKey;

  const target = element ?? document.querySelector('[data-reactroot], #root, #app');
  if (!target) return null;

  // Walk the subtree — the root container itself might not have it
  const queue: Element[] = [target];
  while (queue.length) {
    const el = queue.shift()!;
    for (const key of Object.keys(el)) {
      if (
        key.startsWith('__reactFiber$') ||
        key.startsWith('__reactInternalInstance$')
      ) {
        _fiberKey = key;
        return _fiberKey;
      }
    }
    for (let i = 0; i < el.children.length && i < 10; i++) {
      queue.push(el.children[i]);
    }
  }
  return null;
}

/** Reset cached key — mainly for testing */
export function resetFiberKey(): void {
  _fiberKey = null;
}

// ---------------------------------------------------------------------------
// Component name extraction
// ---------------------------------------------------------------------------

/** Fiber tags for composite (user) components */
const COMPOSITE_TAGS = new Set([
  0, // FunctionComponent
  1, // ClassComponent
  2, // IndeterminateComponent
  11, // ForwardRef
  14, // MemoComponent
  15, // SimpleMemoComponent
]);

export function isComposite(fiber: Fiber): boolean {
  return COMPOSITE_TAGS.has(fiber.tag);
}

/**
 * Get a human-readable component name from a fiber.
 * Handles memo, forwardRef, lazy wrappers.
 */
export function getComponentName(fiber: Fiber): string {
  const type = fiber.type;
  if (!type) return 'Unknown';

  // Direct function/class
  if (typeof type === 'function') {
    return type.displayName || type.name || 'Anonymous';
  }

  // String tag (host elements like 'div')
  if (typeof type === 'string') {
    return type;
  }

  // Memo / ForwardRef wrapper objects
  if (typeof type === 'object') {
    // React.memo: { $$typeof: REACT_MEMO_TYPE, type: ... }
    if (type.type) {
      const inner = type.type;
      return (
        type.displayName ||
        (typeof inner === 'function'
          ? inner.displayName || inner.name
          : null) ||
        'Memo'
      );
    }
    // React.forwardRef: { $$typeof: REACT_FORWARD_REF_TYPE, render: ... }
    if (type.render) {
      return (
        type.displayName ||
        type.render.displayName ||
        type.render.name ||
        'ForwardRef'
      );
    }
  }

  return 'Unknown';
}

// ---------------------------------------------------------------------------
// Pattern matching
// ---------------------------------------------------------------------------

export function matchName(
  name: string,
  pattern: string | RegExp,
): boolean {
  if (typeof pattern === 'string') {
    return name === pattern || name.toLowerCase() === pattern.toLowerCase();
  }
  return pattern.test(name);
}
