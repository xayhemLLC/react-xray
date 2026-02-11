// ---------------------------------------------------------------------------
// React internals — typed loosely since these are private APIs
// ---------------------------------------------------------------------------

/** React Fiber node (internal, not a public React type) */
export interface Fiber {
  tag: number;
  key: string | null;
  type: any;
  stateNode: any;
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
  alternate: Fiber | null;
  memoizedState: any;
  memoizedProps: any;
  pendingProps: any;
  updateQueue: any;
  ref: any;
  flags: number;
  index: number;
  _debugHookTypes?: string[] | null;
  [key: string]: any;
}

/** Internal React renderer (from DevTools hook) */
export interface Renderer {
  overrideHookState?: (
    fiber: Fiber,
    id: number,
    path: string[],
    value: unknown,
  ) => void;
  overrideProps?: (fiber: Fiber, path: string[], value: unknown) => void;
  findFiberByHostInstance?: (instance: any) => Fiber | null;
  getCurrentFiber?: () => Fiber | null;
  version?: string;
  [key: string]: any;
}

/** DevTools global hook shape */
export interface DevToolsHook {
  renderers: Map<number, Renderer>;
  supportsFiber: boolean;
  inject: (renderer: Renderer) => number;
  onCommitFiberRoot: (
    rendererID: number,
    root: FiberRoot,
    priority?: number,
  ) => void;
  onCommitFiberUnmount: (rendererID: number, fiber: Fiber) => void;
  getFiberRoots: (rendererID: number) => Set<FiberRoot>;
  [key: string]: any;
}

/** Fiber root container */
export interface FiberRoot {
  current: Fiber;
  containerInfo: any;
  [key: string]: any;
}

// ---------------------------------------------------------------------------
// Public API types
// ---------------------------------------------------------------------------

export type HookType =
  | 'useState'
  | 'useReducer'
  | 'useEffect'
  | 'useLayoutEffect'
  | 'useMemo'
  | 'useCallback'
  | 'useRef'
  | 'useContext'
  | 'useImperativeHandle'
  | 'useDebugValue'
  | 'useDeferredValue'
  | 'useTransition'
  | 'useId'
  | 'useSyncExternalStore'
  | 'useInsertionEffect'
  | 'unknown';

export interface HookInfo {
  index: number;
  type: HookType;
  value: any;
  /** Only present for useState/useReducer */
  dispatch?: (action: any) => void;
  /** Raw memoizedState node for advanced use */
  _node: any;
}

export interface ComponentInfo {
  name: string;
  fiber: Fiber;
  props: Record<string, any>;
  hooks: HookInfo[];
  element: Element | null;
  key: string | null;
  children: string[];
}

export interface RenderEvent {
  name: string;
  fiber: Fiber;
  phase: 'mount' | 'update';
  timestamp: number;
}

export interface XRayOptions {
  /** Attach to window under this name (default: '__XRAY__') */
  global?: string | false;
  /** Log lifecycle events (default: false) */
  verbose?: boolean;
}

export type RenderCallback = (event: RenderEvent) => void;
export type EventInterceptor = (event: Event) => boolean | void;
export type Unsubscribe = () => void;

export interface XRayInstance {
  find(pattern: string | RegExp): ComponentInfo[];
  findOne(pattern: string | RegExp): ComponentInfo | null;
  inspect(element: Element): ComponentInfo | null;
  inspectSelected(): ComponentInfo | null;
  roots(): Fiber[];
  hooks(fiber: Fiber): HookInfo[];
  props(fiber: Fiber): Record<string, any>;
  stateAt(fiber: Fiber, index: number): any;
  setState(fiber: Fiber, hookIndex: number, value: any): void;
  setProps(fiber: Fiber, partial: Record<string, any>): void;
  onRender(callback: RenderCallback): Unsubscribe;
  onRender(name: string | RegExp, callback: RenderCallback): Unsubscribe;
  intercept(eventType: string, fn: EventInterceptor): Unsubscribe;
  tree(maxDepth?: number): void;
  highlight(fiber: Fiber, color?: string): void;
  unhighlight(): void;
  destroy(): void;
}
