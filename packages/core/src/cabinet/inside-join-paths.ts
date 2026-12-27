// Sloučit vybrané přihrádky (připomínka uživatele 2026-12-27): zmizí jen přepážky mezi vybranými, ostatní přihrádky
// zůstanou. Slučuje se po dvou, které spolu sousedí celou stranou; víc oddělených skupin se sloučí každá zvlášť.
import type { GridPath } from '../panel-grid/types.ts';
import { joinAt } from './inside-join.ts';
import { laidSpaces, spaceKey, spacesOf } from './spaces.ts';
import type { Cabinet, SpaceNode } from './types.ts';

const APART =
  'Vybrané přihrádky spolu nesousedí celou stranou – vyber dvě nebo víc vedle sebe, nebo nad sebou';

/** Vede cesta `tail` od uzlu `n` pořád po kraji (`last` = poslední, jinak první díl) dělení směru `dir`? */
function alongEdge(n: SpaceNode | undefined, tail: GridPath, dir: string, last: boolean): boolean {
  let at = n;
  for (const i of tail) {
    if (at?.kind !== 'split' || at.dir !== dir || i !== (last ? at.children.length - 1 : 0)) return false;
    at = at.children[i] as SpaceNode;
  }
  return true;
}

/** Přepážka mezi přihrádkami a a b (a před b): dělení a pořadí prvního dílu; null = nesousedí celou stranou. */
function between(root: SpaceNode, a: GridPath, b: GridPath): { path: GridPath; i: number } | null {
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  const [i, j] = [a[k], b[k]];
  if (i === undefined || j === undefined || j !== i + 1) return null;
  const path = a.slice(0, k);
  let n: SpaceNode | undefined = root;
  for (const q of path) n = n?.kind === 'split' ? (n.children[q] as SpaceNode) : undefined;
  if (n?.kind !== 'split') return null;
  const ok =
    alongEdge(n.children[i] as SpaceNode, a.slice(k + 1), n.dir, true) &&
    alongEdge(n.children[j] as SpaceNode, b.slice(k + 1), n.dir, false);
  return ok ? { path, i } : null;
}

interface Group {
  path: GridPath;
  /** Kolik vybraných přihrádek už spojuje. */
  n: number;
}

export interface JoinedPaths {
  readonly cabinet: Cabinet;
  /** Nová cesta přihrádky podle staré; chybí = přihrádka zanikla. */
  readonly moves: ReadonlyMap<string, GridPath>;
  /** Sloučené přihrádky. */
  readonly paths: readonly GridPath[];
}

/** První dvojice skupin, kterou jde spojit. */
function nextPair(root: SpaceNode, groups: readonly Group[]) {
  for (const a of groups)
    for (const b of groups) {
      const at = a !== b && between(root, a.path, b.path);
      if (at) return { a, b, at };
    }
  return null;
}

/** Skříň se sloučenými přihrádkami `paths` (dělení = všechny jeho přihrádky); text = proč to nejde. */
export function joinPaths(c: Cabinet, paths: readonly GridPath[]): JoinedPaths | string {
  const leaves = laidSpaces(c).spaces.map((s) => s.path);
  const under = (p: GridPath) => paths.some((q) => q.every((v, i) => p[i] === v));
  let groups: Group[] = leaves.filter(under).map((path) => ({ path, n: 1 }));
  if (groups.length < 2) return 'Vyber aspoň dvě sousední přihrádky';
  let cabinet = c;
  let moves = new Map(leaves.map((p): [string, GridPath] => [spaceKey(p), p]));
  for (let pair = nextPair(spacesOf(c), groups); pair; pair = nextPair(spacesOf(cabinet), groups)) {
    const { a, b, at } = pair;
    const r = joinAt(cabinet, at.path, at.i);
    if (typeof r === 'string') return r;
    const to = (p: GridPath) => r.moves.get(spaceKey(p));
    groups = groups
      .filter((g) => g !== b)
      .flatMap((g) => {
        const path = to(g.path);
        return path ? [{ path, n: g === a ? a.n + b.n : g.n }] : [];
      });
    moves = new Map([...moves].flatMap(([k, p]) => (to(p) ? [[k, to(p) as GridPath]] : [])));
    cabinet = r.cabinet;
  }
  if (groups.some((g) => g.n < 2)) return APART;
  return { cabinet, moves, paths: groups.map((g) => g.path) };
}
