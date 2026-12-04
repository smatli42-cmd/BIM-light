// Náhrada plátna pro testy bez prohlížeče: přijme každé volání kreslení a nic nekreslí. Testy tak můžou
// pustit skutečné vykreslení okna (render, sectionPainter) a hlídat, co se při něm počítá.

/** Kontext 2D, který nic nekreslí; `calls` počítá volání podle názvu metody. */
export function fakeCtx(): CanvasRenderingContext2D & { readonly calls: Record<string, number> } {
  const calls: Record<string, number> = {};
  const state: Record<string | symbol, unknown> = { calls };
  const fixed: Record<string, () => unknown> = {
    measureText: () => ({ width: 10, actualBoundingBoxAscent: 7 }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    createPattern: () => null,
  };
  const proxy = new Proxy(state, {
    get(t, k) {
      if (k in t) return t[k];
      const name = String(k);
      return (...args: unknown[]) => {
        void args;
        calls[name] = (calls[name] ?? 0) + 1;
        return fixed[name]?.();
      };
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
  return proxy as unknown as CanvasRenderingContext2D & { readonly calls: Record<string, number> };
}

/** Plátno bez prohlížeče: jen to, co vykreslení řezu čte a zapisuje (styl kurzoru, údaje pro testy). */
export function fakeCanvas(): HTMLCanvasElement {
  const el = { style: {}, dataset: {}, clientWidth: 800, clientHeight: 800 };
  return el as unknown as HTMLCanvasElement;
}
