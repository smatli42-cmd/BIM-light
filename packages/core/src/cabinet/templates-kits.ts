// Šablony sezení, pultů a volné desky (menu nábytku E4): lavice se sedákem a opěrákem, recepční pult se zvýšenou
// deskou, volná deska na podpěrách. Míry podle praxe (STAV-nabytek-atyp Rozhodl Code): sed 450, pracovní výška
// pultu 750, návštěvnická deska 1100 (stojící člověk se o ni opře), místo na nohy vedle zásuvek.
import { BENCH_SPEC, COUNTER_REMOVED, COUNTER_SPEC } from './kit.ts';
import type { CabinetTemplate } from './templates.ts';
import type { CabinetSpace, SpaceNode } from './types.ts';

export const BENCH_STORAGES = ['open', 'drawers', 'doors'] as const;
export type BenchStorage = (typeof BENCH_STORAGES)[number];

/** Nejširší pole lavice bez příčky (mm) – sedák se neprohne. */
const BENCH_BAY = 900;
export const BENCH_FOAM = 60;
export const BENCH_BACK_FOAM = 40;
export const COUNTER_PEDESTAL = 450;

const bayOf = (storage: BenchStorage): CabinetSpace => ({
  kind: 'panel',
  shelves: 0,
  front: storage === 'open' ? 'none' : storage,
  ...(storage === 'drawers' && { drawers: 1 }),
  ...(storage !== 'open' && { handle: { typeId: '@handleBar:160' } }),
});

export const benchBays = (width: number): number => Math.max(1, Math.ceil(width / BENCH_BAY));

const cols = (children: SpaceNode[], sizes: (number | null)[]): SpaceNode => ({
  kind: 'split',
  dir: 'cols',
  sizes,
  children,
  bar: null,
});

/** Skříňka lavice: stejná pole nejvýš po 900 mm. */
export function benchSpaces(width: number, storage: BenchStorage): SpaceNode {
  const n = benchBays(width);
  const bays = Array.from({ length: n }, () => bayOf(storage));
  return n === 1
    ? bayOf(storage)
    : cols(
        bays,
        bays.map(() => null),
      );
}

/** Úložný prostor lavice, jak ho staví benchSpaces; null = přihrádky někdo upravil. */
export function benchStorageOf(s: SpaceNode): BenchStorage | null {
  const bays = s.kind === 'panel' ? [s] : s.dir === 'cols' ? s.children : [];
  const first = bays[0];
  if (first?.kind !== 'panel') return null;
  const storage = first.front === 'none' ? 'open' : first.front;
  const same =
    bays.every((b) => JSON.stringify(b) === JSON.stringify(first)) && !first.shelves && !first.rails?.length;
  const even = s.kind === 'panel' || s.sizes.every((x) => x === null);
  return same && even && BENCH_STORAGES.includes(storage as BenchStorage) ? (storage as BenchStorage) : null;
}

/** Přihrádky lavice na jiné šířce: stejná pole (i s počtem zásuvek a úchytkou) po 900 mm, ručně dělené zůstanou. */
export function benchSpacesFor(s: SpaceNode, width: number): SpaceNode {
  const bay = s.kind === 'panel' ? s : s.children[0];
  if (!bay || !benchStorageOf(s)) return s;
  const n = benchBays(width);
  if (n === (s.kind === 'panel' ? 1 : s.children.length)) return s;
  return n === 1
    ? bay
    : cols(
        Array.from({ length: n }, () => bay),
        Array.from({ length: n }, () => null),
      );
}

const none: CabinetSpace = { kind: 'panel', shelves: 0, front: 'none' };

export const KIT_TEMPLATES: readonly CabinetTemplate[] = [
  {
    key: 'bench',
    category: 'seating',
    name: 'Lavice (sedák a opěrák)',
    ...{ width: 1600, height: 900, depth: 500, plinth: 60 },
    // Sed 450 = skříňka 372 + deska sedáku 18 + pěna 60.
    ...{ corpusHeight: 372, kit: BENCH_SPEC },
    spaces: benchSpaces(1600, 'open'),
  },
  {
    key: 'counter',
    category: 'counter',
    name: 'Recepční pult (se zvýšenou deskou)',
    ...{ width: 1800, height: 1100, depth: 700, plinth: 60, top: 'rails' as const },
    ...{ corpusHeight: 725, kit: COUNTER_SPEC },
    removed: COUNTER_REMOVED,
    spaces: cols(
      [{ ...none, front: 'drawers', drawers: 3, handle: { typeId: '@handleBar:160' } }, none],
      [COUNTER_PEDESTAL, null],
    ),
  },
  {
    key: 'top-supports',
    category: 'counter',
    name: 'Volná deska (na podpěrách)',
    ...{ width: 1600, height: 750, depth: 700, plinth: 0 },
    parts: [
      {
        ...{ role: 'tableTop', name: 'deska', orientation: 'flat', x: 0, y: 0, z: 725 },
        ...{ length: 1600, width: 700, thickness: 25 },
      },
      {
        ...{ role: 'panel', name: 'podpěra levá', orientation: 'side', x: 100, y: 50, z: 0 },
        ...{ length: 600, width: 725, thickness: 36 },
      },
      {
        ...{ role: 'panel', name: 'podpěra pravá', orientation: 'side', x: 1464, y: 50, z: 0 },
        ...{ length: 600, width: 725, thickness: 36 },
      },
      {
        ...{ role: 'panel', name: 'výztuha', orientation: 'front', x: 136, y: 500, z: 425 },
        ...{ length: 1328, width: 300, thickness: 18 },
      },
    ],
    spaces: none,
  },
];
