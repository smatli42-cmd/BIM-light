// Úpravy mřížky polí (základ 18): rozdělit pole sloupkem / příčkou, sloučit dělení, změnit pole, velikosti.
// Čisté funkce nad neměnným stromem; chybnou cestu hlásí výjimkou (příkaz ji převede na odmítnutí).
import { CommandFailure } from '../commands/types.ts';
import {
  OPERATION_NAMES,
  type AnyPanel,
  type GridNode,
  type GridPanel,
  type GridPath,
  type GridSplit,
  type SplitDir,
} from './types.ts';
import { cellBounds } from './layout.ts';

/** Chybná cesta je řádné odmítnutí příkazu, i když ji příkaz nezachytí (RD-6: cabinet.mergeSpace spadl). */
export class GridPathError extends CommandFailure {
  constructor(message: string) {
    super('invalid', message);
  }
}

export function nodeAt<P extends AnyPanel = GridPanel>(root: GridNode<P>, path: GridPath): GridNode<P> {
  let n: GridNode<P> = root;
  for (const i of path) {
    const child: GridNode<P> | undefined = n.kind === 'split' ? (n as GridSplit<P>).children[i] : undefined;
    if (!child) throw new GridPathError(`V mřížce není pole ${path.join('.')}`);
    n = child;
  }
  return n;
}

/** Strom s uzlem na `path` nahrazeným výsledkem `fn`. */
export function replaceAt<P extends AnyPanel = GridPanel>(
  root: GridNode<P>,
  path: GridPath,
  fn: (n: GridNode<P>) => GridNode<P>,
): GridNode<P> {
  if (!path.length) return fn(root);
  if (root.kind !== 'split') throw new GridPathError(`V mřížce není pole ${path.join('.')}`);
  const sp = root as GridSplit<P>;
  const [i, ...rest] = path as [number, ...number[]];
  if (!sp.children[i]) throw new GridPathError(`V mřížce není pole ${path.join('.')}`);
  const children = sp.children.map((c, k) => (k === i ? replaceAt(c, rest, fn) : c));
  return { ...sp, children };
}

/**
 * Rozdělí pole na `path` sloupkem (cols) nebo příčkou (rows). `at` = velikost prvního dílu v mm (u řad
 * horního), chybí = půlka. Nové pole převezme vlastnosti původního.
 */
export function splitPanel(
  root: GridNode,
  path: GridPath,
  dir: SplitDir,
  at?: number,
  bar: number | null = null,
): GridNode {
  return replaceAt(root, path, (n) => {
    if (n.kind !== 'panel') throw new GridPathError('Dělit jde jen pole');
    const sizes = at !== undefined && at > 0 ? [at, null] : [null, null];
    // Výklop a sklopná dvířka skříně mají závěs nahoře nebo dole i v druhé polovině.
    const flap = ['top', 'bottom'].includes(n.hinge);
    const second: GridPanel = flap ? n : { ...n, hinge: n.hinge === 'left' ? 'right' : 'left' };
    const s: GridSplit = { kind: 'split', dir, sizes, children: [n, dir === 'cols' ? second : n], bar };
    return s;
  });
}

/** Zruší dělení na `path` (nebo dělení, ve kterém leží pole na `path`): zůstane první pole. */
export function mergeAt<P extends AnyPanel = GridPanel>(root: GridNode<P>, path: GridPath): GridNode<P> {
  const target = nodeAt(root, path);
  const at = target.kind === 'split' ? path : path.slice(0, -1);
  return replaceAt(root, at, (n) => firstPanel(n));
}

export function firstPanel<P extends AnyPanel = GridPanel>(n: GridNode<P>): P {
  return n.kind === 'panel' ? (n as P) : firstPanel((n as GridSplit<P>).children[0] as GridNode<P>);
}

/** Změní vlastnosti pole (otevírání, závěsy, výplň). */
export function setPanel(root: GridNode, path: GridPath, patch: Partial<Omit<GridPanel, 'kind'>>): GridNode {
  return replaceAt(root, path, (n) => {
    if (n.kind !== 'panel') throw new GridPathError('Vlastnosti má jen pole, ne dělení');
    return { ...n, ...patch };
  });
}

/** Velikosti dílů a šířka sloupku dělení na `path`. */
export function setSplit<P extends AnyPanel = GridPanel>(
  root: GridNode<P>,
  path: GridPath,
  patch: { sizes?: readonly (number | null)[]; bar?: number | null },
): GridNode<P> {
  return replaceAt(root, path, (node) => {
    if (node.kind !== 'split') throw new GridPathError('Velikosti má jen dělení');
    const n = node as GridSplit<P>;
    if (patch.sizes && patch.sizes.length !== n.children.length)
      throw new GridPathError(`Dělení má ${n.children.length} dílů`);
    return {
      ...n,
      ...(patch.sizes ? { sizes: patch.sizes } : {}),
      ...('bar' in patch ? { bar: patch.bar ?? null } : {}),
    };
  });
}

/** Všechna pole stromu v pořadí zleva / shora. */
export function panelsOf(n: GridNode): GridPanel[] {
  return n.kind === 'panel' ? [n] : n.children.flatMap(panelsOf);
}

/** Zrcadlení (levé ↔ pravé): sloupce v opačném pořadí, závěsy na druhou stranu. */
export function mirrorGrid(n: GridNode): GridNode {
  if (n.kind === 'panel') return { ...n, hinge: n.hinge === 'left' ? 'right' : 'left' };
  const children = n.children.map(mirrorGrid);
  return n.dir === 'cols'
    ? { ...n, children: [...children].reverse(), sizes: [...n.sizes].reverse() }
    : { ...n, children };
}

/** Text pro info box: „2 pole: otvíravě-sklopné, pevné“. */
export function describeGrid(n: GridNode): string {
  const ps = panelsOf(n);
  const ops = ps.map((p) => OPERATION_NAMES[p.op]);
  const same = ops.every((o) => o === ops[0]);
  const word = ps.length === 1 ? 'pole' : ps.length < 5 ? 'pole' : 'polí';
  return `${ps.length} ${word}: ${same ? ops[0] : ops.join(', ')}`;
}

/**
 * Velikosti dílů dělení po posunu hranice `index` (mezi dílem index a index + 1) na `at` mm od začátku
 * dělení – tažení sloupku / štulpu v grafickém editoru (nesymetrické okno, připomínka uživatele 2026-12-10).
 * Díly drží nejméně `min` mm; poslední díl zůstane „zbytek“, ostatní dostanou pevné velikosti.
 */
export function dividerSizes(
  sizes: readonly (number | null)[],
  len: number,
  index: number,
  at: number,
  min: number,
): (number | null)[] {
  const b = cellBounds(sizes, len);
  const [a, c] = [b[index] ?? 0, b[index + 2] ?? len];
  // Úzké sousední díly: mez nejvýš na půl cesty, ať hranice nevyjede za souseda.
  const m = Math.min(min, (c - a) / 2);
  const [lo, hi] = [a + m, c - m];
  const x = Math.round(Math.max(lo, Math.min(hi, at)));
  const nb = b.map((v, i) => (i === index + 1 ? x : v));
  return sizes.map((_, i) => (i === sizes.length - 1 ? null : Math.round((nb[i + 1] ?? 0) - (nb[i] ?? 0))));
}

/**
 * Velikosti dílů, když má díl `index` měřit `size` mm: ostatní pevné díly zůstanou a zbytek dopočte díl „zbytek“.
 * Není-li už žádný jiný, uvolní se sousední díl – jinak by se zadaná velikost poměrně zmenšila (cellBounds).
 */
export function partSizes(
  sizes: readonly (number | null)[],
  index: number,
  size: number | null,
): (number | null)[] {
  if (index < 0 || index >= sizes.length) throw new GridPathError(`Dělení má ${sizes.length} dílů`);
  const out = sizes.map((v, i) => (i === index ? size : v));
  if (out.some((v) => v === null)) return out;
  const free = index === out.length - 1 ? index - 1 : index + 1;
  return out.map((v, i) => (i === free ? null : v));
}
