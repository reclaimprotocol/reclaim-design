/**
 * The class every Reclaim element extends. On a server (Node, Next.js and
 * Nuxt server rendering, workers) there is no `HTMLElement`, so importing an
 * element module would throw. A stand-in keeps those imports safe; elements
 * are only ever constructed in a browser, after `defineReclaimElements()`.
 */
export const ElementBase: typeof HTMLElement = (globalThis.HTMLElement ??
  class {}) as typeof HTMLElement;
