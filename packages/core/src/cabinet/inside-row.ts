// Řada přihrádek pro rychlé skládání klikem na ikonu (pokyn uživatele 2026-12-27): přidat jednu příčku, pevnou polici
// nebo spáru v čele, nebo jednu ubrat. Přihrádky téže řady jsou potom vždy stejně velké; jiné řady se nedotkne.
import { nodeAt, replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../panel-grid/types.ts';
import { equalRow, rowAt, type RowKind } from './inside-equal.ts';
import { joinAt, type Joined } from './inside-join.ts';
import { divideEqual, withTree } from './inside-split.ts';
import { withContents } from './inside-merge.ts';
import { unlocked } from './placed-shelves.ts';
import { handProblem } from './hand-boards.ts';
import { removedAfterSplit } from './removed.ts';
import { copies, pairOf } from './space-copies.ts';
import { laidSpaces, spaceKey, spacesOf } from './spaces.ts';
import type { Cabinet, CabinetSpace, SpaceNode } from './types.ts';

type Split = GridSplit<CabinetSpace>;

const at = (n: SpaceNode, path: GridPath) => nodeAt<CabinetSpace>(n, path);

/** Místa pod `path`, na která krok působí: řada daného druhu jako celek, jinak každá přihrádka zvlášť. */
export function rowPlaces(n: SpaceNode, path: GridPath, kind: RowKind): GridPath[] {
  if (n.kind === 'panel' || rowAt(n, kind)) return [path];
  return n.children.flatMap((k, i) => rowPlaces(k as SpaceNode, [...path, i], kind));
}

/** Přihrádky řady zleva / shora, i když vznikla postupným (vnořeným) dělením. */
export function rowCells(n: SpaceNode, path: GridPath, kind: RowKind): GridPath[] {
  const row = rowAt(n, kind);
  return row ? row.children.flatMap((k, i) => rowCells(k as SpaceNode, [...path, i], kind)) : [path];
}

/** Řada s deskami bez ručních posunů (srovnání je smí posunout); deska zamčená zámečkem = proč to nejde. */
function freeBars(c: Cabinet, path: GridPath, kind: RowKind): Cabinet | string {
  const keys = new Set<string>();
  const walk = (n: SpaceNode, p: GridPath) => {
    const row = rowAt(n, kind);
    if (!row) return;
    keys.add(spaceKey(p));
    row.children.forEach((k, i) => walk(k as SpaceNode, [...p, i]));
  };
  walk(at(spacesOf(c), path), path);
  const mine = (gen = '') => keys.has(/^bar:([^:]+):/.exec(gen)?.[1] ?? '');
  const why = handProblem(
    c,
    c.boards.filter((b) => mine(b.gen)),
    kind.dir === 'cols' ? 'x' : 'z',
  );
  if (why) return why;
  return { ...c, boards: c.boards.map((b) => (b.locked && mine(b.gen) ? unlocked(b) : b)) };
}

/** Nová přihrádka řady: vypadá jako ostatní, jsou-li všechny stejné, jinak je prázdná a otevřená. */
function freshCell(cells: readonly SpaceNode[], kind: RowKind): CabinetSpace {
  const empty: CabinetSpace = { kind: 'panel', shelves: 0, front: 'none' };
  const look = (n: SpaceNode) => {
    if (n.kind !== 'panel') return null;
    const { id: _i, shelves: _s, pullOuts: _p, hinge: _h, rails, ...rest } = n as CabinetSpace;
    return JSON.stringify(kind.dir === 'cols' ? { ...rest, rails } : rest);
  };
  const last = cells[cells.length - 1] as CabinetSpace;
  const first = look(last);
  if (first === null || cells.some((n) => look(n) !== first)) return empty;
  // Tyč a police jsou v řadě nad sebou jen tam, kde visí; vedle sebe je mají všechny sloupce.
  const { id: _i, pullOuts, rails, ...rest } = last;
  const all = kind.dir === 'cols' && cells.every((n) => (n as CabinetSpace).shelves === last.shelves);
  return {
    ...rest,
    shelves: all ? last.shelves : 0,
    ...(all && pullOuts !== undefined && { pullOuts }),
    ...(kind.dir === 'cols' && rails && { rails }),
  };
}

/** Přihrádka rozdělená spárou v čele na dvě. */
function splitFace(c: Cabinet, path: GridPath, sp: CabinetSpace, kind: RowKind): Cabinet | string {
  const children = copies(sp, kind.dir, 2, true);
  const node: Split = { kind: 'split', dir: kind.dir, sizes: [null, null], children, bar: 0 };
  const pair = sp.front === 'doors' && kind.dir === 'cols';
  return withTree(
    c,
    replaceAt<CabinetSpace>(spacesOf(c), path, () => node),
    removedAfterSplit(c.removed, path, 2, pair),
  );
}

/** Přidá do řady na `path` jednu přihrádku (a desku před ní) a řadu srovná; přihrádku rozdělí na dvě stejné. */
export function addToRow(c: Cabinet, path: GridPath, kind: RowKind): Cabinet | string {
  const tree = spacesOf(c);
  const node = at(tree, path);
  const row = rowAt(node, kind);
  if (!row) {
    if (kind.front) return splitFace(c, path, node as CabinetSpace, kind);
    const laid = laidSpaces(c).spaces.find((s) => spaceKey(s.path) === spaceKey(path));
    return laid ? divideEqual(c, laid, kind.dir, 1, true) : 'Tady není přihrádka skříně';
  }
  const free = freeBars(c, path, kind);
  if (typeof free === 'string') return free;
  const cells = rowCells(row, [], kind).map((p) => at(row, p));
  const grown: Split = {
    ...row,
    children: [...row.children, freshCell(cells, kind)],
    sizes: [...row.sizes, null],
  };
  const next = equalRow(
    c,
    replaceAt<CabinetSpace>(tree, path, () => grown),
    path,
    kind,
  );
  const bar = `bar:${spaceKey(path)}:${row.children.length - 1}`;
  return withTree(
    free,
    next,
    c.removed?.filter((g) => g !== bar && !g.startsWith(`${bar}:`)),
  );
}

/** Prázdná přihrádka: nic v ní nezmizí, když se ubere. */
const isEmpty = (n: SpaceNode) => {
  const s = n as CabinetSpace;
  return n.kind === 'panel' && s.front === 'none' && !s.shelves && !s.pullOuts && !s.rails?.length;
};

/** Která přihrádka řady ubude: poslední prázdná, jinak poslední, ve které nestojí spotřebič (`busy`). */
function dropAt(tree: SpaceNode, cells: readonly GridPath[], busy: (path: GridPath) => boolean): number {
  const free = cells.map((_, i) => i).filter((i) => !busy(cells[i] as GridPath));
  const empty = free.filter((i) => isEmpty(at(tree, cells[i] as GridPath)));
  return empty.at(-1) ?? free.at(-1) ?? cells.length - 1;
}

const laidRect = (c: Cabinet, path: GridPath) =>
  laidSpaces(c).spaces.find((s) => spaceKey(s.path) === spaceKey(path))?.rect;

/** Ubere z řady na `path` jednu přihrádku s deskou vedle ní a řadu srovná; null = na `path` žádná řada není. */
export function takeFromRow(
  c: Cabinet,
  path: GridPath,
  kind: RowKind,
  busy: (path: GridPath) => boolean,
): Joined | string | null {
  const tree = spacesOf(c);
  const cells = rowCells(at(tree, path), path, kind);
  if (cells.length < 2) return null;
  const free = freeBars(c, path, kind);
  if (typeof free === 'string') return free;
  const drop = dropAt(tree, cells, busy);
  const right = Math.max(1, drop);
  const [a, b] = [cells[right - 1] as GridPath, cells[right] as GridPath];
  let same = 0;
  while (a[same] === b[same]) same++;
  // Zbývá-li jediná přihrádka z levých a pravých dvířek, je v ní zase pár, ze kterého vznikly.
  const pair = kind.dir === 'cols' && cells.length === 2 ? pairOf(at(tree, a), at(tree, b)) : null;
  const keep = drop ? (pair ? undefined : 'first') : 'second';
  const r = joinAt(free, a.slice(0, same), a[same] as number, keep);
  if (typeof r === 'string') return r;
  const keptPath = r.moves.get(spaceKey(drop ? a : b));
  const gone = at(tree, cells[drop] as GridPath);
  // Přihrádky nad sebou se slijí i s obsahem; ubraný sloupec ho odnese s sebou, sousední má stejný nebo vlastní.
  let joined = spacesOf(r.cabinet);
  if (kind.dir === 'rows' && keptPath) {
    const rect = laidRect(c, cells[drop] as GridPath);
    joined = withContents(joined, keptPath, gone, rect, cells.length === 2);
  } else if (pair && !drop && keptPath) joined = replaceAt<CabinetSpace>(joined, keptPath, () => pair);
  const next = withTree(r.cabinet, equalRow(r.cabinet, joined, path, kind));
  return typeof next === 'string' ? next : { ...r, cabinet: next };
}
