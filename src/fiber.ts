import type { Fiber } from './types';
import { getFiberKey, isComposite } from './utils';

// ---------------------------------------------------------------------------
// DOM ↔ Fiber bridge
// ---------------------------------------------------------------------------

/**
 * Get the fiber attached to a DOM element.
 * React attaches `__reactFiber$<hash>` to host DOM nodes.
 * Root containers may only have `__reactContainer$<hash>` instead.
 */
export function getFiberFromElement(element: Element): Fiber | null {
  // Try the cached fiber key first (fast path)
  const key = getFiberKey(element);
  if (key) {
    const fiber = (element as any)[key];
    if (fiber) return fiber;
  }

  // Fallback: check for __reactContainer$ (root container divs)
  for (const k of Object.keys(element)) {
    if (k.startsWith('__reactContainer$') || k.startsWith('__reactFiber$')) {
      return (element as any)[k] ?? null;
    }
  }

  return null;
}

/**
 * Walk from a fiber up to the nearest composite (user component) ancestor.
 */
export function getNearestCompositeFiber(fiber: Fiber): Fiber | null {
  let current: Fiber | null = fiber;
  while (current) {
    if (isComposite(current)) return current;
    current = current.return;
  }
  return null;
}

/**
 * Get the nearest real DOM node for a fiber.
 * Walks down through composite fibers until we find a HostComponent (tag 5).
 */
export function getElementFromFiber(fiber: Fiber): Element | null {
  // If it's a host fiber, stateNode IS the DOM element
  if (fiber.tag === 5 && fiber.stateNode instanceof Element) {
    return fiber.stateNode;
  }

  // Walk children depth-first looking for a host fiber
  let child: Fiber | null = fiber.child;
  while (child) {
    if (child.tag === 5 && child.stateNode instanceof Element) {
      return child.stateNode;
    }
    // Depth-first: go into child first
    if (child.child) {
      child = child.child;
      continue;
    }
    // Then sibling
    if (child.sibling) {
      child = child.sibling;
      continue;
    }
    // Back-track to find next sibling
    while (child && !child.sibling) {
      child = child.return;
      if (child === fiber) return null; // back at start
    }
    child = child?.sibling ?? null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Tree traversal
// ---------------------------------------------------------------------------

/**
 * Depth-first traversal of the fiber tree.
 * Visitor returns `false` to skip children of the current node.
 */
export function traverseTree(
  root: Fiber,
  visitor: (fiber: Fiber, depth: number) => boolean | void,
): void {
  const stack: Array<{ fiber: Fiber; depth: number }> = [
    { fiber: root, depth: 0 },
  ];

  while (stack.length) {
    const { fiber, depth } = stack.pop()!;
    const descend = visitor(fiber, depth);

    // Push sibling first (processed later) so child is processed next
    if (fiber.sibling) {
      stack.push({ fiber: fiber.sibling, depth });
    }
    if (descend !== false && fiber.child) {
      stack.push({ fiber: fiber.child, depth: depth + 1 });
    }
  }
}

/**
 * Collect all fibers matching a predicate.
 */
export function findComponentFibers(
  root: Fiber,
  predicate: (fiber: Fiber) => boolean,
): Fiber[] {
  const results: Fiber[] = [];
  traverseTree(root, (fiber) => {
    if (predicate(fiber)) {
      results.push(fiber);
    }
  });
  return results;
}
