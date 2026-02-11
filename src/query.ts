import type {
  ComponentInfo,
  EventInterceptor,
  Fiber,
  FiberRoot,
  HookInfo,
  RenderCallback,
  RenderEvent,
  Unsubscribe,
  XRayInstance,
  XRayOptions,
} from './types';
import { installHook, type HookAPI } from './hook';
import {
  findComponentFibers,
  getElementFromFiber,
  getFiberFromElement,
  getNearestCompositeFiber,
  traverseTree,
} from './fiber';
import { dispatchState, getHooks, overrideProps } from './state';
import { addEventInterceptor, removeAllInterceptors } from './events';
import { getComponentName, isComposite, matchName } from './utils';

// ---------------------------------------------------------------------------
// Highlight overlay management
// ---------------------------------------------------------------------------

const OVERLAY_ATTR = 'data-xray-overlay';

function createOverlay(rect: DOMRect, color: string): HTMLDivElement {
  const div = document.createElement('div');
  div.setAttribute(OVERLAY_ATTR, '');
  Object.assign(div.style, {
    position: 'fixed',
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    backgroundColor: color,
    opacity: '0.3',
    pointerEvents: 'none',
    zIndex: '99999',
    border: `2px solid ${color}`,
    boxSizing: 'border-box',
    transition: 'all 0.15s ease',
  });
  document.body.appendChild(div);
  return div;
}

function removeAllOverlays(): void {
  document
    .querySelectorAll(`[${OVERLAY_ATTR}]`)
    .forEach((el) => el.remove());
}

// ---------------------------------------------------------------------------
// ComponentInfo builder
// ---------------------------------------------------------------------------

function buildComponentInfo(fiber: Fiber): ComponentInfo {
  const hooks = isComposite(fiber) ? getHooks(fiber) : [];
  const element = getElementFromFiber(fiber);
  const children: string[] = [];

  // Collect immediate composite children names
  let child = fiber.child;
  while (child) {
    if (isComposite(child)) {
      children.push(getComponentName(child));
    }
    child = child.sibling;
  }

  return {
    name: getComponentName(fiber),
    fiber,
    props: fiber.memoizedProps ?? {},
    hooks,
    element,
    key: fiber.key,
    children,
  };
}

// ---------------------------------------------------------------------------
// Tree printing
// ---------------------------------------------------------------------------

function printTree(roots: FiberRoot[], maxDepth: number): void {
  for (const root of roots) {
    console.group('%c[react-xray] Component Tree', 'color: #61dafb; font-weight: bold');
    traverseTree(root.current, (fiber, depth) => {
      if (depth > maxDepth) return false;
      if (!isComposite(fiber)) return; // skip host elements

      const name = getComponentName(fiber);
      const hooks = getHooks(fiber);
      const indent = '  '.repeat(depth);
      const stateHooks = hooks.filter(
        (h) => h.type === 'useState' || h.type === 'useReducer',
      );

      const parts = [`${indent}${name}`];
      if (fiber.key) parts.push(`key="${fiber.key}"`);
      if (stateHooks.length > 0) {
        const stateStr = stateHooks
          .map((h) => summarize(h.value))
          .join(', ');
        parts.push(`state=[${stateStr}]`);
      }

      console.log(parts.join(' '));
    });
    console.groupEnd();
  }
}

function summarize(val: any): string {
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  if (typeof val === 'string') return val.length > 20 ? `"${val.slice(0, 20)}…"` : `"${val}"`;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) return `[${val.length}]`;
  if (typeof val === 'object') return `{${Object.keys(val).slice(0, 3).join(',')}}`;
  return String(val);
}

// ---------------------------------------------------------------------------
// xray() factory
// ---------------------------------------------------------------------------

export function xray(options?: XRayOptions): XRayInstance {
  const opts: Required<XRayOptions> = {
    global: options?.global ?? '__XRAY__',
    verbose: options?.verbose ?? false,
  };

  const hookAPI: HookAPI = installHook();
  const renderSubs: Array<{
    pattern: string | RegExp | null;
    cb: RenderCallback;
  }> = [];
  const cleanups: Unsubscribe[] = [];

  // Subscribe to commits for onRender
  const unsubCommit = hookAPI.onCommit((_rendererID, root) => {
    if (renderSubs.length === 0) return;
    notifyRenderSubscribers(root.current);
  });
  cleanups.push(unsubCommit);

  function notifyRenderSubscribers(fiber: Fiber): void {
    traverseTree(fiber, (f) => {
      if (!isComposite(f)) return;
      const name = getComponentName(f);
      const event: RenderEvent = {
        name,
        fiber: f,
        phase: f.alternate ? 'update' : 'mount',
        timestamp: performance.now(),
      };

      for (const sub of renderSubs) {
        if (sub.pattern === null || matchName(name, sub.pattern)) {
          try {
            sub.cb(event);
          } catch {
            // don't crash
          }
        }
      }
    });
  }

  function getAllRoots(): FiberRoot[] {
    return hookAPI.getFiberRoots();
  }

  // ------- Build the instance -------

  const instance: XRayInstance = {
    find(pattern: string | RegExp): ComponentInfo[] {
      const results: ComponentInfo[] = [];
      for (const root of getAllRoots()) {
        const fibers = findComponentFibers(root.current, (f) =>
          isComposite(f) && matchName(getComponentName(f), pattern),
        );
        for (const f of fibers) {
          results.push(buildComponentInfo(f));
        }
      }
      return results;
    },

    findOne(pattern: string | RegExp): ComponentInfo | null {
      const all = instance.find(pattern);
      return all[0] ?? null;
    },

    inspect(element: Element): ComponentInfo | null {
      const fiber = getFiberFromElement(element);
      if (!fiber) return null;
      const composite = getNearestCompositeFiber(fiber);
      return composite ? buildComponentInfo(composite) : null;
    },

    inspectSelected(): ComponentInfo | null {
      // DevTools stores the selected element as $0
      const selected = (window as any).$0;
      if (selected instanceof Element) {
        return instance.inspect(selected);
      }
      return null;
    },

    roots(): Fiber[] {
      return getAllRoots().map((r) => r.current);
    },

    hooks(fiber: Fiber): HookInfo[] {
      return getHooks(fiber);
    },

    props(fiber: Fiber): Record<string, any> {
      return fiber.memoizedProps ?? {};
    },

    stateAt(fiber: Fiber, index: number): any {
      const h = getHooks(fiber);
      return h[index]?.value;
    },

    setState(fiber: Fiber, hookIndex: number, value: any): void {
      dispatchState(fiber, hookIndex, value, hookAPI.getRenderers());
    },

    setProps(fiber: Fiber, partial: Record<string, any>): void {
      overrideProps(fiber, partial, hookAPI.getRenderers());
    },

    onRender(
      nameOrCallback: string | RegExp | RenderCallback,
      maybeCallback?: RenderCallback,
    ): Unsubscribe {
      let pattern: string | RegExp | null = null;
      let cb: RenderCallback;

      if (typeof nameOrCallback === 'function') {
        cb = nameOrCallback;
      } else {
        pattern = nameOrCallback;
        cb = maybeCallback!;
      }

      const sub = { pattern, cb };
      renderSubs.push(sub);
      return () => {
        const idx = renderSubs.indexOf(sub);
        if (idx !== -1) renderSubs.splice(idx, 1);
      };
    },

    intercept(eventType: string, fn: EventInterceptor): Unsubscribe {
      const unsub = addEventInterceptor(eventType, fn);
      cleanups.push(unsub);
      return unsub;
    },

    tree(maxDepth = 10): void {
      const roots = getAllRoots();
      if (roots.length === 0) {
        console.warn('[react-xray] No React roots found.');
        return;
      }
      printTree(roots, maxDepth);
    },

    highlight(fiber: Fiber, color = 'rgba(98, 216, 251, 0.5)'): void {
      const el = getElementFromFiber(fiber);
      if (!el) {
        console.warn('[react-xray] No DOM element found for fiber.');
        return;
      }
      const rect = el.getBoundingClientRect();
      createOverlay(rect, color);
    },

    unhighlight(): void {
      removeAllOverlays();
    },

    destroy(): void {
      hookAPI.destroy();
      removeAllInterceptors();
      removeAllOverlays();
      for (const cleanup of cleanups) {
        try { cleanup(); } catch { /* */ }
      }
      cleanups.length = 0;
      renderSubs.length = 0;

      if (opts.global) {
        delete (window as any)[opts.global];
      }

      if (opts.verbose) {
        console.log('[react-xray] destroyed');
      }
    },
  };

  // ------- Global exposure -------
  if (opts.global) {
    (window as any)[opts.global] = instance;
  }

  if (opts.verbose) {
    const rootCount = getAllRoots().length;
    const rendererCount = hookAPI.getRenderers().size;
    console.log(
      `[react-xray] initialized — ${rootCount} root(s), ${rendererCount} renderer(s)`,
    );
  }

  return instance;
}
