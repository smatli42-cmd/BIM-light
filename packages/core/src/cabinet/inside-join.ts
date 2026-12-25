// Sloučit přihrádky na jedné přepážce (menu nábytku, Vnitřek › Sloučit – maketa schválená 26. 12. 2026): zmizí jen
// kliknutá příčka nebo pevná police, ostatní zůstanou stát. Obsah má sloučená přihrádka po první z obou. Rozdíl
// proti cabinet.mergeSpace, které zruší celé dělení i s ostatními deskami.
import { replaceAt } from '../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../panel-grid/types.ts';
import { barOfBoard } from './double.ts';
import { withTree } from './inside-split.ts';
import { laidSpaces, spaceKey, spacesOf } from './spaces.ts';
import type { Board, Cabinet, CabinetSpace, SpaceNode } from './types.ts';

type Split = GridSplit<CabinetSpace>;

const isPanel = (n: SpaceNode): n is CabinetSpace => n.kind === 'panel';
const firstLeaf = (n: SpaceNode): CabinetSpace => (isPanel(n) ? n : firstLeaf(n.children[0] as SpaceNode));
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

/** Sloučí díly a a b vedle sebe; vnořené dělení téhož směru přijde jen o svůj krajní díl. */
function joined(
  c: Cabinet,
  pair: readonly [SpaceNode, SpaceNode],
  paths: readonly [GridPath, GridPath],
  dir: string,
): SpaceNode {
  const [a, b] = pair;
  if (!isPanel(a) && a.dir === dir) {
    const i = a.children.length - 1;
    const kid = joined(c, [a.children[i] as SpaceNode, b], [[...paths[0], i], paths[1]], dir);
    return replaced(c, a as Split, paths[0], i, 1, kid);
  }
  if (!isPanel(b) && b.dir === dir) {
    const kid = joined(c, [a, b.children[0] as SpaceNode], [paths[0], [...paths[1], 0]], dir);
    return replaced(c, b as Split, paths[1], 0, 1, kid);
  }
  return isPanel(a) ? a : firstLeaf(a);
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
  const i = Number(/^bar:[^:]+:(\d+)/.exec(board.gen ?? '')?.[1] ?? 0);
  const bar = `bar:${spaceKey(at.path)}:`;
  const before = unique(spacesOf(c));
  const after = replaceAt<CabinetSpace>(before, at.path, (n) => {
    const s = n as Split;
    const pair = [s.children[i] as SpaceNode, s.children[i + 1] as SpaceNode] as const;
    const kid = joined(
      c,
      pair,
      [
        [...at.path, i],
        [...at.path, i + 1],
      ],
      s.dir,
    );
    return replaced(c, s, at.path, i, 2, kid);
  });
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
  const boards = c.boards.flatMap((b) => {
    const gen = b.gen && moved(b.gen);
    return b.gen ? (gen ? [{ ...b, gen }] : []) : [b];
  });
  const removed = c.removed?.map(moved).filter((g): g is string => !!g);
  const next = withTree({ ...c, boards }, after, removed);
  return typeof next === 'string' ? next : { cabinet: next, moves: map };
}
