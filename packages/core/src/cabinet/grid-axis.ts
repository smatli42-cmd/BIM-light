// Mřížka polí skříně (přihrádky, čela) měří velikosti dílů jako světlosti / viditelné rozměry; mřížka polí
// (panel-grid) měří osa k ose. Převod stromu na osové velikosti pro layoutGrid.
import type { AnyPanel, GridNode, GridRect, GridSplit } from '../panel-grid/types.ts';

/**
 * Velikosti dílů ve skříni jsou světlosti (truhlář měří mezi deskami): rovnoměrné díly mají stejnou
 * světlost. Mřížka polí měří osa k ose – strom se před rozložením převede na osové velikosti.
 */
export function toAxis<P extends AnyPanel>(
  n: GridNode<P>,
  len: (r: GridRect, cols: boolean) => number,
  r: GridRect,
  bar: number,
): GridNode<P> {
  if (n.kind === 'panel') return n;
  const sp = n as GridSplit<P>;
  const b = sp.double !== undefined ? 2 * bar + sp.double : (sp.bar ?? bar);
  const cols = sp.dir === 'cols';
  const count = sp.children.length;
  const free = Math.max(0, len(r, cols) - (count - 1) * b);
  const fixed = sp.sizes.reduce<number>((a, v) => a + (v ?? 0), 0);
  const flex = sp.sizes.filter((v) => v == null).length;
  const scale = fixed > free || (!flex && fixed > 0) ? free / fixed : 1;
  const rest = flex ? Math.max(0, free - fixed * scale) / flex : 0;
  const clear = sp.sizes.map((v) => (v == null ? rest : v * scale));
  let at = cols ? r.x0 : r.z1;
  const children = sp.children.map((c, i) => {
    const w = clear[i] as number;
    const cr = cols ? { ...r, x0: at, x1: at + w } : { ...r, z0: at - w, z1: at };
    at = cols ? at + w + b : at - w - b;
    return toAxis(c, len, cr, bar);
  });
  const sizes = clear.map((w, i) => w + ((i > 0 ? 1 : 0) + (i < count - 1 ? 1 : 0)) * (b / 2));
  return { ...sp, bar: b, sizes, children };
}
