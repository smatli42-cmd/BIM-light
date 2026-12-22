// Řada dílů jednoho dělení (docs/maketa-editor-typu.md, pravidlo 5): další sloupek v řadě přidá sousední díl místo
// vnořeného dělení, zrušení jednoho dílu ho připojí k sousedovi. Ostatní díly si velikost podrží.
import { GridPathError, mergeAt, nodeAt, replaceAt, splitPanel } from './edit.ts';
import type { GridNode, GridPath, GridSplit, SplitDir } from './types.ts';

export type RowSizes = readonly (number | null)[];

/** Dělení, do jehož řady by nové dělení pole na `path` patřilo: stejný směr a stejný spoj (sloupek / štulp). */
export function rowOf(root: GridNode, path: GridPath, dir: SplitDir, bar: number | null): GridPath | null {
  if (!path.length) return null;
  const up = path.slice(0, -1);
  const n = nodeAt(root, up);
  return n.kind === 'split' && n.dir === dir && (n.bar === 0) === (bar === 0) ? up : null;
}

/** O kolik se smí stejné díly lišit zaokrouhlením na celé mm. */
const EVEN = 1.5;

/** Stejné díly jsou „zbytek“ – zůstanou stejné i po změně rozměru okna. */
function evened(sizes: RowSizes, widths: readonly number[]): RowSizes {
  const [first = 0] = widths;
  return widths.every((w) => Math.abs(w - first) <= EVEN) ? sizes.map(() => null) : sizes;
}

/** Díly, které se nemění, drží dnešní velikost, i když byly „zbytek“. */
const kept = (v: number | null, width: number, free: boolean) => (v === null && free ? Math.round(width) : v);

const widthsOf = (bounds: readonly number[]) => bounds.slice(1).map((b, i) => b - (bounds[i] ?? 0));

/**
 * Rozdělí pole na `path`; leží-li v řadě stejného směru a spoje, přibude v ní díl. `at` = první díl od začátku pole
 * (v řadě od osy sousedního sloupku), chybí = půlka. `boundsAt` = hranice dílů dělení na cestě.
 */
export function splitInRow(
  root: GridNode,
  p: { readonly path: GridPath; readonly dir: SplitDir; readonly at?: number; readonly bar: number | null },
  boundsAt: (path: GridPath) => readonly number[],
): GridNode {
  const up = rowOf(root, p.path, p.dir, p.bar);
  if (!up) return evenHalves(splitPanel(root, p.path, p.dir, p.at, p.bar), p.path, boundsAt);
  const i = p.path[p.path.length - 1] as number;
  return replaceAt(root, up, (node) => {
    const n = node as GridSplit;
    const widths = widthsOf(boundsAt(up));
    const own = widths[i] ?? 0;
    const first = Math.round(p.at ?? own / 2);
    if (first <= 0 || first >= own)
      throw new GridPathError(`Díl musí být menší než pole (${Math.round(own)} mm)`);
    const pair = splitPanel(n.children[i] as GridNode, [], p.dir) as GridSplit;
    const v = n.sizes[i] ?? null;
    const sizes = n.sizes.flatMap((x, k) =>
      k === i ? [first, v === null ? null : v - first] : [kept(x, widths[k] ?? 0, v === null)],
    );
    const parts = widths.flatMap((w, k) => (k === i ? [first, w - first] : [w]));
    const children = n.children.flatMap((c, k) => (k === i ? pair.children : [c]));
    return { ...n, children, sizes: evened(sizes, parts) };
  });
}

function evenHalves(
  root: GridNode,
  path: GridPath,
  boundsAt: (path: GridPath) => readonly number[],
): GridNode {
  return replaceAt(root, path, (node) => {
    const n = node as GridSplit;
    const [first, half] = [n.sizes[0] ?? null, (boundsAt(path).at(-1) ?? 0) / 2];
    return first !== null && half && Math.abs(first - half) <= EVEN ? { ...n, sizes: [null, null] } : n;
  });
}

/** Zruší jen díl na `path`: jeho místo dostane soused vlevo (nahoře). Ze dvou dílů zbude první jako dřív. */
export function mergePart(
  root: GridNode,
  path: GridPath,
  boundsAt: (path: GridPath) => readonly number[],
): GridNode {
  const up = path.slice(0, -1);
  const row = path.length ? nodeAt(root, up) : null;
  if (row?.kind !== 'split' || row.children.length < 3) return mergeAt(root, path);
  const i = path[path.length - 1] as number;
  const to = i > 0 ? i - 1 : 1;
  const widths = widthsOf(boundsAt(up));
  const [a, b] = [row.sizes[i] ?? null, row.sizes[to] ?? null];
  const free = a === null || b === null;
  const sizes = row.sizes
    .map((v, k) => (k === to ? (free ? null : (a ?? 0) + (b ?? 0)) : kept(v, widths[k] ?? 0, free)))
    .filter((_, k) => k !== i);
  const parts = widths.map((w, k) => (k === to ? w + (widths[i] ?? 0) : w)).filter((_, k) => k !== i);
  const children = row.children.filter((_, k) => k !== i);
  return replaceAt(root, up, () => ({ ...row, children, sizes: evened(sizes, parts) }));
}
