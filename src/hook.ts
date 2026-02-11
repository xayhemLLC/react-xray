import type { DevToolsHook, Fiber, FiberRoot, Renderer } from './types';
import { getFiberFromElement } from './fiber';

// ---------------------------------------------------------------------------
// DevTools hook management
// ---------------------------------------------------------------------------

export interface HookAPI {
  /** All known fiber roots across all renderers */
  getFiberRoots(): FiberRoot[];
  /** All discovered renderers */
  getRenderers(): Map<number, Renderer>;
  /** Subscribe to future commits */
  onCommit(
    cb: (rendererID: number, root: FiberRoot) => void,
  ): () => void;
  /** Tear down wrappers */
  destroy(): void;
}

/**
 * Install or wrap the React DevTools global hook.
 *
 * Works in three scenarios:
 * 1. DevTools extension already installed the hook → piggyback on it
 * 2. No hook exists but React already loaded → create hook, discover roots from DOM
 * 3. No hook, no React yet → install hook and wait (uncommon for our use case)
 */
export function installHook(): HookAPI {
  const win = window as any;
  const commitListeners: Array<
    (rendererID: number, root: FiberRoot) => void
  > = [];
  let destroyed = false;

  // ------- Ensure the global hook exists -------
  let hook: DevToolsHook = win.__REACT_DEVTOOLS_GLOBAL_HOOK__;

  if (!hook) {
    // Create a minimal DevTools hook
    hook = {
      renderers: new Map(),
      supportsFiber: true,
      inject(renderer: Renderer) {
        const id = hook.renderers.size + 1;
        hook.renderers.set(id, renderer);
        return id;
      },
      onCommitFiberRoot() {},
      onCommitFiberUnmount() {},
      getFiberRoots(rendererID: number) {
        return (hook as any)._fiberRoots?.get(rendererID) ?? new Set();
      },
    };
    (hook as any)._fiberRoots = new Map<number, Set<FiberRoot>>();
    win.__REACT_DEVTOOLS_GLOBAL_HOOK__ = hook;
  }

  // ------- Wrap onCommitFiberRoot -------
  const originalOnCommit = hook.onCommitFiberRoot.bind(hook);

  hook.onCommitFiberRoot = (
    rendererID: number,
    root: FiberRoot,
    priority?: number,
  ) => {
    // Track roots so getFiberRoots works even without the extension
    if (!hook.getFiberRoots(rendererID).has(root)) {
      let rootSet = (hook as any)._fiberRoots?.get(rendererID);
      if (!rootSet) {
        rootSet = new Set<FiberRoot>();
        if (!(hook as any)._fiberRoots) {
          (hook as any)._fiberRoots = new Map();
        }
        (hook as any)._fiberRoots.set(rendererID, rootSet);
      }
      rootSet.add(root);
    }

    // Call original (e.g. React DevTools)
    originalOnCommit(rendererID, root, priority);

    // Notify our listeners
    if (!destroyed) {
      for (const cb of commitListeners) {
        try {
          cb(rendererID, root);
        } catch {
          // don't crash the commit pipeline
        }
      }
    }
  };

  // ------- Discover existing roots from the DOM -------
  const discoveredRoots = discoverExistingRoots(hook);

  // ------- Public API -------
  return {
    getFiberRoots(): FiberRoot[] {
      const roots: FiberRoot[] = [];

      // From the DevTools hook
      for (const [rendererID] of hook.renderers) {
        const set = hook.getFiberRoots(rendererID);
        if (set) {
          for (const root of set) {
            roots.push(root);
          }
        }
      }

      // From DOM discovery (deduped)
      for (const root of discoveredRoots) {
        if (!roots.includes(root)) {
          roots.push(root);
        }
      }

      return roots;
    },

    getRenderers(): Map<number, Renderer> {
      return hook.renderers;
    },

    onCommit(
      cb: (rendererID: number, root: FiberRoot) => void,
    ): () => void {
      commitListeners.push(cb);
      return () => {
        const idx = commitListeners.indexOf(cb);
        if (idx !== -1) commitListeners.splice(idx, 1);
      };
    },

    destroy() {
      destroyed = true;
      commitListeners.length = 0;
      // Restore original
      hook.onCommitFiberRoot = originalOnCommit;
    },
  };
}

// ---------------------------------------------------------------------------
// DOM-based root discovery (post-load fallback)
// ---------------------------------------------------------------------------

/**
 * When we load after React has already rendered, the DevTools hook may not
 * have captured any roots. Scan common mount points in the DOM.
 */
function discoverExistingRoots(hook: DevToolsHook): FiberRoot[] {
  const roots: FiberRoot[] = [];
  const candidates = document.querySelectorAll(
    '#root, #app, #__next, [data-reactroot]',
  );

  for (const el of candidates) {
    // React 18+ stores _reactRootContainer on the DOM container
    const container = el as any;

    // createRoot (React 18)
    if (container._reactRootContainer) {
      const fiberRoot =
        container._reactRootContainer._internalRoot ??
        container._reactRootContainer;
      if (fiberRoot?.current) {
        roots.push(fiberRoot);
      }
      continue;
    }

    // React 18 concurrent — __reactContainer$...
    for (const key of Object.keys(container)) {
      if (key.startsWith('__reactContainer$')) {
        // This is a fiber, walk up to the root
        let fiber: Fiber | null = container[key];
        while (fiber?.return) fiber = fiber.return;
        if (fiber?.stateNode?.current) {
          roots.push(fiber.stateNode);
        }
        break;
      }
    }

    // Fallback: get any fiber from a child element and walk up
    if (roots.length === 0 && el.children.length > 0) {
      const childFiber = getFiberFromElement(el.children[0]);
      if (childFiber) {
        let fiber: Fiber | null = childFiber;
        while (fiber?.return) fiber = fiber.return;
        if (fiber?.stateNode?.current) {
          roots.push(fiber.stateNode);
        }
      }
    }
  }

  return roots;
}
