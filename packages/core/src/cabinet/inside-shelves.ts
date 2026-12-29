// Nastavitelné a výsuvné police ve výšce kliknutí (menu nábytku, Vnitřek › Police): nová police sedne tam, kam se
// kliklo, a ostatní zůstanou stát – všechny proto dostanou zámek. Rovnoměrně je vrátí evenShelves. Při dělení
// přihrádky se police v ručních výškách přenesou do nových dílů, aby neprocházely příčkou.
import type { GridPath, GridRect } from '../panel-grid/types.ts';
import { replaceAt } from '../panel-grid/edit.ts';
import { unlocked } from './placed-shelves.ts';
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
  boards: c.boards.map((b) => (inSpace(b, path) ? unlocked(b) : b)),
});

/** Má přihrádka police v ručních výškách? */
export const hasPlacedShelves = (c: Cabinet, path: GridPath) => shelvesIn(c, path).some((b) => b.locked);

/** Díl přihrádky po rozdělení a police, které do něj patří. */
export interface ShelfPart {
  readonly rect: GridRect;
  readonly path: GridPath;
}

/**
 * Police v ručních výškách podle dílů: pro každý díl ty, které v něm stojí (nastavitelné, výsuvné) odspodu. `byCenter` =
 * mezi díly není deska, police na hranici patří dílu, ve kterém má střed.
 */
export function placedByPart(c: Cabinet, path: GridPath, parts: readonly ShelfPart[], byCenter = false) {
  const all = shelvesIn(c, path);
  if (!all.some((b) => b.locked)) return null;
  const inside = (r: GridRect, b: Board) => {
    const mid = b.z + b.thickness / 2;
    return byCenter ? mid >= r.z0 && mid < r.z1 : b.z >= r.z0 && b.z + b.thickness <= r.z1;
  };
  const within = (r: GridRect, kind: ShelfKind) =>
    all.filter((b) => b.gen?.startsWith(kind) && inside(r, b)).sort((a, b) => a.z - b.z);
  return parts.map((p) => ({
    path: p.path,
    shelf: within(p.rect, 'shelf'),
    pullout: within(p.rect, 'pullout'),
  }));
}

export type PlacedShelves = NonNullable<ReturnType<typeof placedByPart>>;

/** Klíč dílce v dílu přihrádky → police, ze které vznikne. */
function sources(placed: PlacedShelves): ReadonlyMap<string, Board> {
  const out = new Map<string, Board>();
  for (const p of placed) {
    p.shelf.forEach((b, i) => out.set(genOf('shelf', p.path, i), b));
    p.pullout.forEach((b, i) => out.set(genOf('pullout', p.path, i), b));
  }
  return out;
}

/** Klíč dílce, který zanikne: přestavba ho zruší i s tím, co na něm stojí, a jeho číslo nedá jinému. */
export const GONE = 'gone:';

/**
 * Před dělením: police přejde do prvního dílu, ve kterém stojí (kování a dekor zůstanou na ní), jiná zanikne. `keep` =
 * dělí se jen čelo, police si nechá i ruční míry.
 */
export function handShelves(c: Cabinet, path: GridPath, placed: PlacedShelves, keep = false): Cabinet {
  const gens = new Map<string, string>();
  for (const [gen, b] of sources(placed)) if (!gens.has(b.id)) gens.set(b.id, gen);
  const boards = c.boards.map((b) =>
    inSpace(b, path) ? { ...(keep ? b : unlocked(b)), gen: gens.get(b.id) ?? GONE + b.gen } : b,
  );
  return { ...c, boards };
}

/** Po dělení: police dílů do původních výšek; další kus téže police má stejný dekor. */
export function putShelves(c: Cabinet, placed: PlacedShelves): Cabinet {
  const from = sources(placed);
  const boards = c.boards.map((b) => {
    const src = b.gen ? from.get(b.gen) : undefined;
    if (!src) return b;
    const { cutouts: _c, outline: _o, outlineBlockId: _i, edgeProfiles: _e, ...plain } = src;
    const whole = src.id === b.id && src.length === b.length && src.width === b.width;
    return { ...(whole ? src : plain), ...b, z: src.z, locked: true };
  });
  return { ...c, boards };
}
