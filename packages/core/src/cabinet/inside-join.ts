// Sloučit přihrádky na jedné přepážce (menu nábytku, Vnitřek › Sloučit – maketa schválená 26. 12. 2026): zmizí jen
// kliknutá příčka nebo pevná police, ostatní zůstanou stát. Obsah má sloučená přihrádka po první z obou, ale co
// vzniklo rozdělením, se vrátí: pár dvířek z levých a pravých, police a zásuvky nad sebou se sečtou. Rozdíl
// proti cabinet.mergeSpace, které zruší celé dělení i s ostatními deskami.
import { replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../panel-grid/types.ts';
import { drawerCount } from './drawers.ts';
import { barOfBoard } from './double.ts';
import { GONE } from './inside-shelves.ts';
import { withContents } from './inside-merge.ts';
import { withTree } from './inside-split.ts';
import { relaxed, unlocked } from './placed-shelves.ts';
import { pairOf } from './space-copies.ts';
import { laidSpaces, placedOf, spaceKey, spacesOf, withPlaced } from './spaces.ts';
import type { Board, Cabinet, CabinetSpace, SpaceNode } from './types.ts';

type Split = GridSplit<CabinetSpace>;

const isPanel = (n: SpaceNode): n is CabinetSpace => n.kind === 'panel';
/** Uzel stromu na cestě. */
const nodeAt = (n: SpaceNode, path: GridPath): SpaceNode =>
  path.reduce((x: SpaceNode, i) => (isPanel(x) ? x : (x.children[i] as SpaceNode)), n);
/** Každý uzel jako vlastní objekt – podle něj se po sloučení pozná, kam se přihrádka přesunula. */
const unique = (n: SpaceNode): SpaceNode =>
  isPanel(n) ? { ...n } : { ...n, children: n.children.map((k) => unique(k as SpaceNode)) };

/** Skutečná světlost uzlů stromu ve směru `dir`. */
function clearOf(c: Cabinet, at: GridPath, cols: boolean): number {
  const r = laidSpaces(c)
    .spaces.filter((s) => at.every((v, i) => s.path[i] === v))
    .map((s) => s.rect);
  const lo = Math.min(...r.map((x) => (cols ? x.x0 : x.z0)));
  const hi = Math.max(...r.map((x) => (cols ? x.x1 : x.z1)));
  return Math.round((hi - lo) * 10) / 10;
}

/** Upravené dělení → původní: jeho desky (a kování na nich) zůstanou tytéž. */
const ORIGIN = new WeakMap<SpaceNode, SpaceNode>();

/** Dělení s jedním dílem místo dvou: ostatní díly drží dnešní světlost, sloučený vezme zbytek. */
function replaced(c: Cabinet, n: Split, at: GridPath, i: number, count: 1 | 2, kid: SpaceNode): SpaceNode {
  if (n.children.length - count < 1) return kid;
  const cols = n.dir === 'cols';
  const keep = n.children.map((k, k0) => ({ k: k as SpaceNode, w: clearOf(c, [...at, k0], cols) }));
  keep.splice(i, count, { k: kid, w: 0 });
  const out = {
    ...n,
    children: keep.map((x) => x.k),
    sizes: keep.map((x) => (x.k === kid ? null : x.w)),
  };
  ORIGIN.set(out, n);
  return out;
}

interface How {
  /** Který z obou dílů při ubrání zůstane celý; chybí = Sloučit (desky napříč se natáhnou). */
  readonly keep?: Keep | undefined;
  /** Klíče přihrádek, jejichž dvířka se spojila v pár (levá, pravá). */
  pair?: readonly [string, string];
}

/** Obsah přihrádky bez polic a zásuvek, které uživatel smazal: součtem by se vrátily. */
function withoutRemoved(c: Cabinet, n: CabinetSpace, path: GridPath): CabinetSpace {
  const gone = (kind: string) => {
    const start = `${kind}:${spaceKey(path)}:`;
    return (c.removed ?? []).filter((g) => g.startsWith(start)).length;
  };
  const [pulls, fronts] = [gone('pullout'), n.front === 'drawers' ? gone('front') : 0];
  return {
    ...n,
    shelves: Math.max(0, n.shelves - gone('shelf') - pulls),
    ...(pulls && { pullOuts: Math.max(0, (n.pullOuts ?? 0) - pulls) }),
    ...(fronts && { drawers: Math.max(1, drawerCount(n) - fronts) }),
  };
}

/** Jedna přihrádka ze dvou; null = obsah jen první z nich. */
function together(
  c: Cabinet,
  [a, b]: readonly [SpaceNode, SpaceNode],
  [aPath, bPath]: readonly [GridPath, GridPath],
  dir: string,
  how: How,
): SpaceNode | null {
  if (!isPanel(a) || !isPanel(b)) return null;
  if (dir === 'cols') {
    const pair = pairOf(a, b);
    if (pair) how.pair = [spaceKey(aPath), spaceKey(bPath)];
    return pair;
  }
  const rect = laidSpaces(c).spaces.find((s) => spaceKey(s.path) === spaceKey(bPath))?.rect;
  return withContents(a, [], withoutRemoved(c, b, bPath), rect, true);
}

type Keep = 'first' | 'second';

/**
 * Sloučí díly a a b vedle sebe; vnořené dělení téhož směru přijde jen o svůj krajní díl. Je-li jeden z dílů dělený
 * napříč, natáhnou se jeho desky přes obě přihrádky; jsou-li dělené oba, sloučit nejde (null).
 */
function joined(
  c: Cabinet,
  pair: readonly [SpaceNode, SpaceNode],
  paths: readonly [GridPath, GridPath],
  dir: string,
  how: How,
): SpaceNode | null {
  const [a, b] = pair;
  if (!isPanel(a) && a.dir === dir) {
    const i = a.children.length - 1;
    const kid = joined(c, [a.children[i] as SpaceNode, b], [[...paths[0], i], paths[1]], dir, how);
    return kid && replaced(c, a as Split, paths[0], i, 1, kid);
  }
  if (!isPanel(b) && b.dir === dir) {
    const kid = joined(c, [a, b.children[0] as SpaceNode], [paths[0], [...paths[1], 0]], dir, how);
    return kid && replaced(c, b as Split, paths[1], 0, 1, kid);
  }
  if (how.keep) return how.keep === 'first' ? a : b;
  const one = together(c, pair, paths, dir, how);
  if (one) {
    ORIGIN.set(one, a);
    return one;
  }
  if (isPanel(b)) return a;
  return isPanel(a) ? b : null;
}

/** Staré cesty uzlů → nové (podle totožnosti uzlu ve stromu). */
function moves(before: SpaceNode, after: SpaceNode): ReadonlyMap<string, GridPath> {
  const walk = (n: SpaceNode, at: GridPath, on: (n: SpaceNode, at: GridPath) => void) => {
    on(n, at);
    if (!isPanel(n)) n.children.forEach((k, i) => walk(k as SpaceNode, [...at, i], on));
  };
  const now = new Map<SpaceNode, GridPath>();
  walk(after, [], (n, at) => now.set(ORIGIN.get(n) ?? n, at));
  const out = new Map<string, GridPath>();
  walk(before, [], (n, at) => {
    const to = now.get(n);
    if (to) out.set(spaceKey(at), to);
  });
  return out;
}

const GEN = /^(front|shelf|pullout|drawer|bar):([^:]+):(.*)$/;

export interface Joined {
  readonly cabinet: Cabinet;
  /** Nová cesta přihrádky podle staré; chybí = přihrádka zanikla. */
  readonly moves: ReadonlyMap<string, GridPath>;
}

/** Skříň bez přepážky `board` (příčka nebo pevná police z dělení); text = proč to nejde. */
export function joinAtBar(c: Cabinet, board: Board): Joined | string {
  const at = barOfBoard(c, board.id);
  if (!at) return 'Sloučit jde jen přes příčku nebo pevnou polici';
  return joinAt(c, at.path, Number(/^bar:[^:]+:(\d+)/.exec(board.gen ?? '')?.[1] ?? 0));
}

/** Skříň, ve které díly i a i + 1 dělení na `path` tvoří jeden; text = proč to nejde. */
export function joinAt(c: Cabinet, path: GridPath, i: number, keep?: Keep): Joined | string {
  const bar = `bar:${spaceKey(path)}:`;
  const before = unique(spacesOf(c));
  const s = nodeAt(before, path) as Split;
  const sides = [
    [...path, i],
    [...path, i + 1],
  ] as const;
  const how: How = { keep };
  const kid = joined(c, [nodeAt(before, sides[0]), nodeAt(before, sides[1])], sides, s.dir, how);
  if (!kid) return 'Na obou stranách jsou další desky napříč – nejdřív slouč přihrádky na jedné straně';
  const after = replaceAt<CabinetSpace>(before, path, () => replaced(c, s, path, i, 2, kid));
  // Nadřazená dělení jsou pořád táž, jejich desky (a kování na nich) zůstanou.
  path.forEach((_, k) => ORIGIN.set(nodeAt(after, path.slice(0, k)), nodeAt(before, path.slice(0, k))));
  const map = moves(before, after);
  const moved = (gen: string): string | null => {
    const m = GEN.exec(gen);
    if (!m) return gen;
    const left = how.pair && how.pair[1] === m[2] && m[1] === 'front' && map.get(how.pair[0]);
    if (left) return `front:${spaceKey(left)}:1`;
    const to = map.get(m[2] as string);
    if (!to) return null;
    // Desky téhož dělení za zrušenou mají číslo o jedno menší.
    const [k, ...rest] = (m[3] as string).split(':');
    const own = gen.startsWith(bar);
    if (own && Number(k) === i) return null;
    const n = own && Number(k) > i ? Number(k) - 1 : k;
    return `${m[1]}:${spaceKey(to)}:${[n, ...rest].join(':')}`;
  };
  const placed = placedOf(c);
  const boards = relaxed(c.boards, placed).map((b) => {
    const gen = b.gen && moved(b.gen);
    return !b.gen ? b : gen ? { ...b, gen } : { ...unlocked(b), gen: GONE + b.gen };
  });
  const removed = c.removed?.map(moved).filter((g): g is string => !!g);
  const next = withTree({ ...c, boards }, after, removed);
  if (typeof next === 'string') return next;
  return { cabinet: withPlaced(next, c.boards, placed), moves: map };
}
