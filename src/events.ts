import type { EventInterceptor, Unsubscribe } from './types';

// ---------------------------------------------------------------------------
// Capture-phase event interception
// ---------------------------------------------------------------------------

interface ActiveInterceptor {
  type: string;
  fn: EventInterceptor;
  handler: (e: Event) => void;
}

const interceptors: ActiveInterceptor[] = [];

/**
 * Add a capture-phase event interceptor on `document`.
 *
 * Capture phase fires before React's delegated listeners (React 17+ delegates
 * to the root container, not document, but capture on document still fires first).
 *
 * If `fn` returns `false`, the event is stopped via `stopImmediatePropagation()`.
 */
export function addEventInterceptor(
  type: string,
  fn: EventInterceptor,
): Unsubscribe {
  const handler = (e: Event) => {
    const result = fn(e);
    if (result === false) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  };

  document.addEventListener(type, handler, true); // capture phase

  const entry: ActiveInterceptor = { type, fn, handler };
  interceptors.push(entry);

  return () => {
    document.removeEventListener(type, handler, true);
    const idx = interceptors.indexOf(entry);
    if (idx !== -1) interceptors.splice(idx, 1);
  };
}

/**
 * Remove all active interceptors. Called by xray.destroy().
 */
export function removeAllInterceptors(): void {
  for (const entry of interceptors) {
    document.removeEventListener(entry.type, entry.handler, true);
  }
  interceptors.length = 0;
}
