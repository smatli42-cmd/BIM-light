// Sloučit přihrádky na jedné přepážce (menu nábytku, Vnitřek › Sloučit – maketa schválená 26. 12. 2026): zmizí jen
// kliknutá příčka nebo pevná police, ostatní zůstanou stát. Obsah má sloučená přihrádka po první z obou. Rozdíl
// proti cabinet.mergeSpace, které zruší celé dělení i s ostatními deskami.
import { replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../panel-grid/types.ts';
import { barOfBoard } from './double.ts';
import { GONE } from './inside-shelves.ts';
import { withTree } from './inside-split.ts';
import { relaxed, unlocked } from './placed-shelves.ts';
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

/** Který z obou dílů při ubrání zůstane celý; chybí = Sloučit (obsah prvního, desky napříč se natáhnou). */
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
  keep?: Keep,
): SpaceNode | null {
  const [a, b] = pair;
  if (!isPanel(a) && a.dir === dir) {
    const i = a.children.length - 1;
    const kid = joined(c, [a.children[i] as SpaceNode, b], [[...paths[0], i], paths[1]], dir, keep);
    return kid && replaced(c, a as Split, paths[0], i, 1, kid);
  }
  if (!isPanel(b) && b.dir === dir) {
    const kid = joined(c, [a, b.children[0] as SpaceNode], [paths[0], [...paths[1], 0]], dir, keep);
    return kid && replaced(c, b as Split, paths[1], 0, 1, kid);
  }
  if (keep) return keep === 'first' ? a : b;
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
  const kid = joined(c, [nodeAt(before, sides[0]), nodeAt(before, sides[1])], sides, s.dir, keep);
  if (!kid) return 'Na obou stranách jsou další desky napříč – nejdřív slouč přihrádky na jedné straně';
  const after = replaceAt<CabinetSpace>(before, path, () => replaced(c, s, path, i, 2, kid));
  const map = moves(before, after);
  const moved = (gen: string): string | null => {
    const m = GEN.exec(gen);
    if (!m) return gen;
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
