// Výšky základu a jeho částí nad ±0,000 (mm). Horní líc = spodek nosné vrstvy desky (návrh 3.7), pevné části
// stojí na základové spáře a jedna část bere zbytek po modulu; co na násobek nevyjde, dostane pas (3.3).
import { insidePolygons } from '../covering/clip-line.ts';
import { pointAt, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { FootingBase, FootingValues } from './resolve.ts';
import type { Footing, FootingPart, FootingType } from './types.ts';

/** Spodek nosné vrstvy desky nad ±0,000 (vrstvy skladby jdou zdola). */
export function slabCoreBottom(m: Model, s: Slab): number {
  const type = m.slabTypes[s.typeId];
  const layers = (type && m.compositions[type.compositionId]?.layers) || [];
  const first = layers.findIndex((l) => l.function === 'core');
  const below = layers.slice(0, Math.max(0, first)).reduce((t, l) => t + l.thickness, 0);
  return slabLevels(m, s).bottom + below;
}

/** Nosná deska na úrovni podlahy nebo pod ní; strop vedený v tomtéž podlaží (kladné odsazení) to není. */
export const isFloorSlab = (m: Model, s: Slab): boolean =>
  s.slabFunction === 'structure' && s.topOffset <= 0 && !!m.slabTypes[s.typeId]?.loadBearing;

/** Nejnižší nosná deska podlaží nad bodem základu; null = žádná tam není. */
export function slabOver(m: Model, f: Footing, at: Vec2): Slab | null {
  const over = allSlabs(m).filter(
    (s) =>
      s.storeyId === f.storeyId &&
      isFloorSlab(m, s) &&
      insidePolygons(at, [{ outer: s.outline, holes: s.holes ?? [] }]),
  );
  return over.sort((a, b) => slabCoreBottom(m, a) - slabCoreBottom(m, b))[0] ?? null;
}

export interface FootingRange {
  readonly top: number;
  readonly bottom: number;
  /** Horní líc měl být pod deskou, ale žádná tam není – bere se spodek stěny. */
  readonly noSlab: boolean;
}

/** Horní líc a základová spára nad ±0,000. */
export function footingRange(
  m: Model,
  f: Footing,
  v: FootingValues,
  base: FootingBase,
  wall: Wall | null,
): FootingRange {
  const floor = m.storeys[f.storeyId]?.elevation ?? 0;
  const bottom = floor + v.bottom;
  const { at, offset } = v.top;
  if (at === 'level') return { top: floor + offset, bottom, noSlab: false };
  const slab = at === 'slab' ? slabOver(m, f, pointAt(base.path, 0.5)) : null;
  if (slab) return { top: slabCoreBottom(m, slab) + offset, bottom, noSlab: false };
  const foot = wall ? wallHeight(m, wall).bottom : floor;
  return { top: foot + offset, bottom, noSlab: at === 'slab' };
}

export interface PartLevel {
  readonly part: FootingPart;
  readonly z0: number;
  readonly z1: number;
}

export interface PartLevels {
  /** Části shora dolů (nulové vynechané). */
  readonly parts: readonly PartLevel[];
  /** O kolik je pevná část vyšší, protože zbytek nevyšel na modul (mm). */
  readonly rest: number;
}

/** Rozdělí výšku `top`–`bottom` na části typu. */
export function partLevels(type: FootingType, top: number, bottom: number): PartLevels {
  const total = Math.max(0, top - bottom);
  const fixed = type.parts.reduce((s, p) => s + (p.height === 'rest' ? 0 : p.height), 0);
  const flexible = type.parts.findIndex((p) => p.height === 'rest');
  const free = Math.max(0, total - fixed);
  const module = type.parts[flexible]?.module;
  const flex = flexible < 0 ? 0 : module ? Math.floor((free + 0.01) / module) * module : free;
  // Rozdíl (i celý přebytek typu bez zbytku) dostane část pod ní, jinak poslední.
  const taker = flexible >= 0 && flexible < type.parts.length - 1 ? flexible + 1 : type.parts.length - 1;
  const extra = total - Math.min(total, fixed) - flex;
  let z = top;
  const parts: PartLevel[] = [];
  type.parts.forEach((part, i) => {
    const own = part.height === 'rest' ? flex : part.height + (i === taker ? extra : 0);
    const z0 = i === type.parts.length - 1 ? bottom : Math.max(bottom, z - own);
    if (z - z0 > 0.01) parts.push({ part, z0, z1: z });
    z = z0;
  });
  return { parts, rest: flexible >= 0 ? extra : 0 };
}
