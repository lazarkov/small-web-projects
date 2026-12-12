/**
 * Just enough of a browser for the game's rules and battle to run in Node:
 * storage, and a canvas whose drawing calls do nothing (the unit models
 * paint small textures at build time). Import this before anything else.
 */

const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;

g.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

/** Any property is a function that returns the same object, so every drawing call chain works. */
const noop: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'canvas' ? fakeCanvas() : k === 'width' || k === 'height' ? 1 : noop),
  apply: () => noop,
  set: () => true,
});

function fakeCanvas(): Record<string, unknown> {
  return { width: 1, height: 1, style: {}, getContext: () => noop, toDataURL: () => '' };
}

g.document = { createElement: () => fakeCanvas() };
g.window = g;
g.matchMedia = () => ({ matches: false, addEventListener() {} });
