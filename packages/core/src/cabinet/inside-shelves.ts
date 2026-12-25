// Nastavitelné a výsuvné police ve výšce kliknutí (menu nábytku, Vnitřek › Police): nová police sedne tam, kam se
// kliklo, a ostatní zůstanou stát – všechny proto dostanou zámek. Rovnoměrně je vrátí evenShelves. Při dělení
// přihrádky se police v ručních výškách přenesou do nových dílů, aby neprocházely příčkou.
import type { GridPath, GridRect } from '../panel-grid/types.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import { spaceKey, spacesOf } from './spaces.ts';
import type { Board, Cabinet, CabinetSpace, SpaceNode } from './types.ts';

type ShelfKind = 'shelf' | 'pullout';

const genOf = (kind: ShelfKind, path: GridPath, i: number) => `${kind}:${spaceKey(path)}:${i}`;
const inSpace = (b: Board, path: GridPath) =>
  !!b.gen && (b.gen.startsWith(`shelf:${spaceKey(path)}:`) || b.gen.startsWith(`pullout:${spaceKey(path)}:`));

/** Police přihrádky (nastavitelné i výsuvné). */
export const shelvesIn = (c: Cabinet, path: GridPath) => c.boards.filter((b) => inSpace(b, path));

const withPanel = (c: Cabinet, path: GridPath, fn: (s: CabinetSpace) => CabinetSpace): SpaceNode =>
  replaceAt<CabinetSpace>(spacesOf(c), path, (n) => (n.kind === 'panel' ? fn(n) : n));

/** Skříň s další policí v přihrádce ve výšce z (spodní hrana); `rebuild` = přestavba dílců. */
export function addShelf(
  c: Cabinet,
  path: GridPath,
  panel: CabinetSpace,
  kind: ShelfKind,
  z: number,
  rebuild: (c: Cabinet, n: SpaceNode) => Cabinet | string,
): Cabinet | string {
  const pull = kind === 'pullout';
  const gen = genOf(kind, path, pull ? (panel.pullOuts ?? 0) : panel.shelves);
  const still = { ...c, boards: c.boards.map((b) => (inSpace(b, path) ? { ...b, locked: true } : b)) };
  const removed = c.removed?.filter((g) => g !== gen);
  const spaces = withPanel(c, path, (s) =>
    pull ? { ...s, pullOuts: (s.pullOuts ?? 0) + 1 } : { ...s, shelves: s.shelves + 1 },
  );
  const next = rebuild(removed ? { ...still, removed } : still, spaces);
  if (typeof next === 'string') return next;
  return { ...next, boards: next.boards.map((b) => (b.gen === gen ? { ...b, z, locked: true } : b)) };
}

/** Police přihrádky zase rovnoměrně: zámky pryč, výšky dopočte přestavba. */
export const freeShelves = (c: Cabinet, path: GridPath): Cabinet => ({
  ...c,
  boards: c.boards.map((b) => {
    if (!inSpace(b, path)) return b;
    const { locked: _, ...free } = b;
    return free;
  }),
});

/** Má přihrádka police v ručních výškách? */
export const hasPlacedShelves = (c: Cabinet, path: GridPath) => shelvesIn(c, path).some((b) => b.locked);

/** Díl přihrádky po rozdělení a police, které do něj patří. */
export interface ShelfPart {
  readonly rect: GridRect;
  readonly path: GridPath;
}

/** Police v ručních výškách podle dílů: pro každý díl jejich výšky (nastavitelné, výsuvné). */
export function placedByPart(c: Cabinet, path: GridPath, parts: readonly ShelfPart[]) {
  const all = shelvesIn(c, path);
  if (!all.some((b) => b.locked)) return null;
  const zs = (r: GridRect, kind: ShelfKind) =>
    all.filter((b) => b.gen?.startsWith(kind) && b.z >= r.z0 && b.z + b.thickness <= r.z1).map((b) => b.z);
  return parts.map((p) => ({ path: p.path, shelf: zs(p.rect, 'shelf'), pullout: zs(p.rect, 'pullout') }));
}

export type PlacedShelves = NonNullable<ReturnType<typeof placedByPart>>;

/** Skříň bez polic původní přihrádky (před dělením) – jinak by zamčené zůstaly stát přes příčku. */
export const withoutShelves = (c: Cabinet, path: GridPath): Cabinet => ({
  ...c,
  boards: c.boards.filter((b) => !inSpace(b, path)),
});

/** Po dělení: police dílů do původních výšek. */
export function putShelves(c: Cabinet, placed: PlacedShelves): Cabinet {
  const at = new Map<string, number>();
  for (const p of placed) {
    p.shelf.forEach((z, i) => at.set(genOf('shelf', p.path, i), z));
    p.pullout.forEach((z, i) => at.set(genOf('pullout', p.path, i), z));
  }
  const boards = c.boards.map((b) => {
    const z = b.gen ? at.get(b.gen) : undefined;
    return z === undefined ? b : { ...b, z, locked: true };
  });
  return { ...c, boards };
}
