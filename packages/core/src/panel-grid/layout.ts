// Rozložení mřížky polí do obdélníku (základ 18): pole a sloupky / příčky jako obdélníky v rovině.
// Velikost dílu se měří osa k ose sloupku; krajní díl od hrany obdélníku. Díly bez velikosti si rozdělí
// zbytek rovným dílem; když pevné díly přesáhnou délku, zmenší se poměrně.
import type { AnyPanel, GridNode, GridPanel, GridPath, GridRect, GridSplit, SplitDir } from './types.ts';

export interface LaidPanel<P extends AnyPanel = GridPanel> {
  readonly path: GridPath;
  readonly rect: GridRect;
  readonly panel: P;
}

export interface LaidBar {
  /** Cesta k dělení, kterému sloupek / příčka patří, a index mezery (mezi dílem i a i+1). */
  readonly path: GridPath;
  readonly index: number;
  readonly dir: SplitDir;
  readonly rect: GridRect;
}

/** Dělení v obdélníku `rect`: hranice dílů po délce od začátku (sloupce zleva, řady shora), i u štulpu. */
export interface LaidSplit {
  readonly path: GridPath;
  readonly dir: SplitDir;
  readonly rect: GridRect;
  readonly bounds: readonly number[];
}

export interface GridLayout<P extends AnyPanel = GridPanel> {
  readonly panels: readonly LaidPanel<P>[];
  readonly bars: readonly LaidBar[];
  readonly splits: readonly LaidSplit[];
}

/** Hranice dílů po délce `len` (od 0): n + 1 čísel. */
export function cellBounds(sizes: readonly (number | null)[], len: number): number[] {
  const fixed = sizes.reduce<number>((s, v) => s + (v ?? 0), 0);
  const flex = sizes.filter((v) => v === null).length;
  const scale = fixed > len || (!flex && fixed > 0) ? len / fixed : 1;
  const rest = flex ? Math.max(0, len - fixed * scale) / flex : 0;
  const out = [0];
  for (const v of sizes) out.push((out[out.length - 1] as number) + (v === null ? rest : v * scale));
  return out;
}

function walk<P extends AnyPanel>(
  node: GridNode<P>,
  rect: GridRect,
  path: GridPath,
  defaultBar: number,
  out: { panels: LaidPanel<P>[]; bars: LaidBar[]; splits: LaidSplit[] },
): void {
  if (node.kind === 'panel') {
    out.panels.push({ path, rect, panel: node as P });
    return;
  }
  node = node as GridSplit<P>;
  const bar = node.bar ?? defaultBar;
  const cols = node.dir === 'cols';
  const len = cols ? rect.x1 - rect.x0 : rect.z1 - rect.z0;
  const b = cellBounds(node.sizes, len);
  out.splits.push({ path, dir: node.dir, rect, bounds: b });
  // Sloupce zleva, řady shora: souřadnice dílu i.
  const at = (i: number): [number, number] =>
    cols
      ? [rect.x0 + (b[i] as number), rect.x0 + (b[i + 1] as number)]
      : [rect.z1 - (b[i + 1] as number), rect.z1 - (b[i] as number)];
  node.children.forEach((child, i) => {
    let [a, c] = at(i);
    const first = i === 0;
    const last = i === node.children.length - 1;
    // Strana k sousedovi se zmenší o půl sloupku (u řad je „před“ nahoře).
    if (cols) {
      if (!first) a += bar / 2;
      if (!last) c -= bar / 2;
    } else {
      if (!last) a += bar / 2;
      if (!first) c -= bar / 2;
    }
    const r = cols ? { ...rect, x0: a, x1: c } : { ...rect, z0: a, z1: c };
    walk(child, r, [...path, i], defaultBar, out);
    if (!last && bar > 0) {
      const axis = cols ? rect.x0 + (b[i + 1] as number) : rect.z1 - (b[i + 1] as number);
      const br = cols
        ? { ...rect, x0: axis - bar / 2, x1: axis + bar / 2 }
        : { ...rect, z0: axis - bar / 2, z1: axis + bar / 2 };
      out.bars.push({ path, index: i, dir: node.dir, rect: br });
    }
  });
}

/** Pole a sloupky / příčky mřížky v obdélníku `rect` (světlost rámu). */
export function layoutGrid<P extends AnyPanel = GridPanel>(
  root: GridNode<P>,
  rect: GridRect,
  defaultBar: number,
): GridLayout<P> {
  const out = { panels: [] as LaidPanel<P>[], bars: [] as LaidBar[], splits: [] as LaidSplit[] };
  walk(root, rect, [], defaultBar, out);
  return out;
}

/** Pole, do kterého padne bod (x, z), nebo null. */
export function panelAt<P extends AnyPanel>(
  layout: GridLayout<P>,
  x: number,
  z: number,
): LaidPanel<P> | null {
  return (
    layout.panels.find((p) => x >= p.rect.x0 && x <= p.rect.x1 && z >= p.rect.z0 && z <= p.rect.z1) ?? null
  );
}
