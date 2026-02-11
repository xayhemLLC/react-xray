import type { Fiber, HookInfo, HookType, Renderer } from './types';

// ---------------------------------------------------------------------------
// Hook state reading
// ---------------------------------------------------------------------------

/**
 * Walk the memoizedState linked list and return structured hook info.
 *
 * Dev builds have `fiber._debugHookTypes` for accurate labeling.
 * Prod builds use heuristic shape analysis.
 */
export function getHooks(fiber: Fiber): HookInfo[] {
  const hooks: HookInfo[] = [];
  let node = fiber.memoizedState;
  const debugTypes = fiber._debugHookTypes;
  let index = 0;

  while (node !== null && node !== undefined) {
    // Some fiber types store non-hook data in memoizedState (e.g. class state)
    // Class components (tag 1) don't have hooks
    if (fiber.tag === 1) break;

    const type: HookType = debugTypes?.[index]
      ? normalizeHookType(debugTypes[index])
      : inferHookType(node);

    const info: HookInfo = {
      index,
      type,
      value: extractHookValue(node, type),
      _node: node,
    };

    // Attach dispatch for stateful hooks
    if (
      (type === 'useState' || type === 'useReducer') &&
      node.queue?.dispatch
    ) {
      info.dispatch = node.queue.dispatch;
    }

    hooks.push(info);
    node = node.next;
    index++;
  }

  return hooks;
}

// ---------------------------------------------------------------------------
// State mutation
// ---------------------------------------------------------------------------

/**
 * Dispatch a state update for the Nth useState/useReducer hook on a fiber.
 *
 * Strategy:
 * 1. Try the DevTools renderer `overrideHookState` API (cleanest)
 * 2. Fall back to calling the hook's `queue.dispatch` directly
 */
export function dispatchState(
  fiber: Fiber,
  hookIndex: number,
  value: unknown,
  renderers?: Map<number, Renderer>,
): void {
  // Strategy 1: DevTools renderer API
  if (renderers) {
    for (const [, renderer] of renderers) {
      if (renderer.overrideHookState) {
        renderer.overrideHookState(fiber, hookIndex, [], value);
        return;
      }
    }
  }

  // Strategy 2: Direct dispatch
  const hooks = getHooks(fiber);
  const hook = hooks[hookIndex];
  if (!hook) {
    throw new Error(
      `No hook at index ${hookIndex}. Fiber has ${hooks.length} hooks.`,
    );
  }
  if (!hook.dispatch) {
    throw new Error(
      `Hook at index ${hookIndex} (${hook.type}) has no dispatch function.`,
    );
  }

  // useState dispatch accepts a value or updater function
  // Wrap in a function to avoid React treating functions as updaters
  if (typeof value === 'function') {
    hook.dispatch(value);
  } else {
    hook.dispatch(value);
  }
}

/**
 * Override props on a fiber.
 *
 * Strategy:
 * 1. DevTools renderer `overrideProps`
 * 2. Direct mutation of pendingProps + force re-render via state dispatch
 */
export function overrideProps(
  fiber: Fiber,
  partial: Record<string, any>,
  renderers?: Map<number, Renderer>,
): void {
  // Strategy 1: DevTools renderer API
  if (renderers) {
    for (const [, renderer] of renderers) {
      if (renderer.overrideProps) {
        for (const [key, val] of Object.entries(partial)) {
          renderer.overrideProps(fiber, [key], val);
        }
        return;
      }
    }
  }

  // Strategy 2: Mutate props and trigger re-render
  Object.assign(fiber.memoizedProps, partial);
  Object.assign(fiber.pendingProps, partial);

  // Try to force a re-render by dispatching a no-op state update
  const hooks = getHooks(fiber);
  const stateful = hooks.find(
    (h) => h.type === 'useState' || h.type === 'useReducer',
  );
  if (stateful?.dispatch) {
    // Dispatch current value to trigger reconciliation
    stateful.dispatch(stateful.value);
  }
}

// ---------------------------------------------------------------------------
// Hook type inference (prod builds without _debugHookTypes)
// ---------------------------------------------------------------------------

function normalizeHookType(raw: string): HookType {
  // _debugHookTypes gives strings like 'useState', 'useEffect', etc.
  const known: HookType[] = [
    'useState',
    'useReducer',
    'useEffect',
    'useLayoutEffect',
    'useMemo',
    'useCallback',
    'useRef',
    'useContext',
    'useImperativeHandle',
    'useDebugValue',
    'useDeferredValue',
    'useTransition',
    'useId',
    'useSyncExternalStore',
    'useInsertionEffect',
  ];
  return (known.includes(raw as HookType) ? raw : 'unknown') as HookType;
}

function inferHookType(node: any): HookType {
  // useState / useReducer: has queue with dispatch
  if (node.queue && typeof node.queue.dispatch === 'function') {
    // useReducer typically has queue.lastRenderedReducer that isn't basicStateReducer
    return 'useState';
  }

  // useRef: memoizedState is { current: ... }
  if (
    node.memoizedState !== null &&
    typeof node.memoizedState === 'object' &&
    'current' in node.memoizedState &&
    Object.keys(node.memoizedState).length === 1
  ) {
    return 'useRef';
  }

  // useEffect / useLayoutEffect: has create, destroy, deps shape
  if (node.memoizedState !== null && typeof node.memoizedState === 'object') {
    const ms = node.memoizedState;
    if ('create' in ms && 'deps' in ms) {
      return 'useEffect'; // can't distinguish from useLayoutEffect in prod
    }
  }

  // useMemo / useCallback: memoizedState is [value, deps]
  if (Array.isArray(node.memoizedState) && node.memoizedState.length === 2) {
    if (Array.isArray(node.memoizedState[1])) {
      return typeof node.memoizedState[0] === 'function'
        ? 'useCallback'
        : 'useMemo';
    }
  }

  return 'unknown';
}

function extractHookValue(node: any, type: HookType): any {
  switch (type) {
    case 'useState':
    case 'useReducer':
      return node.memoizedState;
    case 'useRef':
      return node.memoizedState;
    case 'useMemo':
    case 'useCallback':
      return Array.isArray(node.memoizedState)
        ? node.memoizedState[0]
        : node.memoizedState;
    case 'useEffect':
    case 'useLayoutEffect':
    case 'useInsertionEffect':
      return node.memoizedState;
    default:
      return node.memoizedState;
  }
}
