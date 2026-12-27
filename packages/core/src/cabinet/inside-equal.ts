// Srovnat na stejné (menu nábytku, Vnitřek): všechny přihrádky téhož směru vedle sebe (nebo nad sebou) dostanou
// stejnou světlost, i když vznikly postupným dělením (vnořená dělení). Rozdíl proti cabinet.setSpaceSize equal,
// které srovná jen díly jednoho dělení.
import { nodeAt, replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit, SplitDir } from '../panel-grid/types.ts';
import { barThickness } from './inside-split.ts';
import { laidSpaces, spacesOf } from './spaces.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from './types.ts';

type Split = GridSplit<CabinetSpace>;

/** Co se srovnává: směr, a když na tom záleží, jen dělení čelem (front) nebo jen deskou. */
export interface RowKind {
  readonly dir: SplitDir;
  readonly front?: boolean;
}

/** Dělení daného druhu, jinak null. */
export const rowAt = (n: SpaceNode, k?: RowKind): Split | null => {
  if (n.kind !== 'split' || (k && n.dir !== k.dir)) return null;
  return k?.front === undefined || (n.bar === 0) === k.front ? (n as Split) : null;
};

/** Dělení, od kterého se srovnává: nejvyšší nepřerušená řada téhož směru nad přihrádkou. */
export function equalRoot(root: SpaceNode, path: GridPath): GridPath | null {
  let at = rowAt(nodeAt<CabinetSpace>(root, path)) ? path : path.slice(0, -1);
  const first = rowAt(nodeAt<CabinetSpace>(root, at));
  if (!first) return null;
  while (at.length && rowAt(nodeAt<CabinetSpace>(root, at.slice(0, -1)), { dir: first.dir }))
    at = at.slice(0, -1);
  return at;
}

/** Tloušťka desky mezi díly dělení (zdvojená = dvě desky a mezera, jen čelo = 0). */
const barOf = (n: Split, t: number) => (n.double !== undefined ? 2 * t + n.double : (n.bar ?? t));

/** Počet srovnávaných přihrádek a součet desek mezi nimi. */
function measure(n: SpaceNode, kind: RowKind, t: number): { count: number; bars: number } {
  const s = rowAt(n, kind);
  if (!s) return { count: 1, bars: 0 };
  const kids = s.children.map((k) => measure(k as SpaceNode, kind, t));
  return {
    count: kids.reduce((a, k) => a + k.count, 0),
    bars: kids.reduce((a, k) => a + k.bars, 0) + (s.children.length - 1) * barOf(s, t),
  };
}

function evened(n: SpaceNode, kind: RowKind, t: number, w: number): SpaceNode {
  const s = rowAt(n, kind);
  if (!s) return n;
  const children = s.children.map((k) => evened(k as SpaceNode, kind, t, w));
  // Samé přihrádky = rovnoměrné dělení (drží i po změně skříně); vnořené dostanou světlost v mm.
  const plain = s.children.every((k) => !rowAt(k as SpaceNode, kind));
  const sizes = children.map((k, i) => {
    if (plain || i === children.length - 1) return null;
    const m = measure(k, kind, t);
    return Math.round((m.count * w + m.bars) * 10) / 10;
  });
  return { ...s, children, sizes };
}

/** Přihrádky srovnané na stejnou světlost; text = proč nejsou co srovnat. */
export function equalSpaces(c: Cabinet, path: GridPath): SpaceNode | string {
  const root = spacesOf(c);
  const at = equalRoot(root, path);
  if (!at) return 'Přihrádka nemá souseda, se kterým by šla srovnat';
  return equalRow(c, root, at, { dir: (nodeAt<CabinetSpace>(root, at) as Split).dir });
}

/** Strom `tree` se srovnanou řadou na cestě `at`; vnější rozměr řady je dnešní, z přihrádek skříně `c`. */
export function equalRow(c: Cabinet, tree: SpaceNode, at: GridPath, kind: RowKind): SpaceNode {
  const row = rowAt(nodeAt<CabinetSpace>(tree, at), kind);
  if (!row) return tree;
  const t = barThickness(c);
  const rects = laidSpaces(c)
    .spaces.filter((s) => at.every((v, i) => s.path[i] === v))
    .map((s) => s.rect);
  const cols = kind.dir === 'cols';
  const lo = Math.min(...rects.map((r) => (cols ? r.x0 : r.z0)));
  const hi = Math.max(...rects.map((r) => (cols ? r.x1 : r.z1)));
  const m = measure(row, kind, t);
  return replaceAt<CabinetSpace>(tree, at, () => evened(row, kind, t, (hi - lo - m.bars) / m.count));
}
