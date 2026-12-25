// Výšky základu a jeho částí nad ±0,000 (mm). Horní líc = spodek nosné vrstvy desky (návrh 3.7), pevné části
// stojí na základové spáře a jedna část bere zbytek po modulu; co na násobek nevyjde, dostane pas (3.3).
import { insidePolygons } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { padMain } from './pads.ts';
import type { FootingValues } from './resolve.ts';
import { DEFAULT_FOOTING_BOTTOM, type Footing, type FootingPart, type FootingType } from './types.ts';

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
  isStructural(s) && s.topOffset <= 0 && !!m.slabTypes[s.typeId]?.loadBearing;

/** Nejnižší nosná deska podlaží nad bodem základu; null = žádná tam není. */
export function slabOver(m: Model, f: Pick<Footing, 'storeyId'>, at: Vec2): Slab | null {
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
  /** Horní líc měl být pod deskou, ale žádná tam není – bere se spodek stěny nebo sloupku. */
  readonly noSlab: boolean;
}

/** Z čeho se počítají výšky: místo, nad kterým se hledá deska, a spodek hostitele (chybí = podlaha). */
export interface FootingStand {
  readonly at: Vec2;
  readonly foot: number | null;
}

export const wallStand = (m: Model, at: Vec2, wall: Wall | null): FootingStand => ({
  at,
  foot: wall ? wallHeight(m, wall).bottom : null,
});

/** Výška typu s pevnými částmi (patka). */
const typeHeight = (t: FootingType): number =>
  t.parts.reduce((s, p) => s + (p.height === 'rest' ? 0 : p.height), 0);

/** Horní líc a základová spára nad ±0,000. */
export function footingRange(
  m: Model,
  f: Footing,
  t: FootingType,
  v: FootingValues,
  stand: FootingStand,
): FootingRange {
  const floor = m.storeys[f.storeyId]?.elevation ?? 0;
  const { at, offset } = v.top;
  const slab = at === 'slab' ? slabOver(m, f, stand.at) : null;
  const top =
    at === 'level' ? floor + offset : (slab ? slabCoreBottom(m, slab) : (stand.foot ?? floor)) + offset;
  // Patka bez vlastní spáry má výšku svého typu; pas ji má zadanou vždy.
  const own = v.bottom ?? (t.shape === 'pad' ? null : DEFAULT_FOOTING_BOTTOM);
  return {
    top,
    bottom: own === null ? top - typeHeight(t) : floor + own,
    noSlab: at === 'slab' && !slab,
  };
}

export interface PartLevel {
  readonly part: FootingPart;
  readonly z0: number;
  readonly z1: number;
  /** Výška stupně celé části, když je díl jen její kus (odskok pasu). */
  readonly step?: number;
  /** Zkosení celé části (od–do), když je díl jen její kus. */
  readonly slope?: TaperRange;
}

/** Výšky, mezi kterými se zkosená část zužuje (mm nad ±0,000). */
export interface TaperRange {
  readonly z0: number;
  readonly z1: number;
}

/** Zkosení dílu: drží se horního líce části, výšku nad typ i pod něj nese svislá část. */
export function taperOf(p: PartLevel): TaperRange | null {
  if (p.part.profile !== 'taper') return null;
  if (p.slope) return p.slope;
  const z0 = Math.max(p.z0, p.z1 - (p.part.taperHeight ?? 0));
  return p.z1 - z0 > 0.01 ? { z0, z1: p.z1 } : null;
}

export interface PartLevels {
  /** Části shora dolů (nulové vynechané). */
  readonly parts: readonly PartLevel[];
  /** O kolik je pevná část vyšší, protože zbytek nevyšel na modul (mm). */
  readonly rest: number;
}

/** Patka: rozdíl proti výšce typu (i záporný) nese hlavní část, podkladní vrstvy pod ní drží svou tloušťku. */
function padLevels(type: FootingType, top: number, bottom: number): PartLevels {
  const main = padMain(type);
  const extra = top - bottom - typeHeight(type);
  let z = top;
  const parts = type.parts.flatMap((part): PartLevel[] => {
    const own = Math.max(0, Number(part.height) + (part === main ? extra : 0));
    const level = { part, z0: Math.max(bottom, z - own), z1: z };
    z = level.z0;
    return level.z1 - level.z0 > 0.01 ? [level] : [];
  });
  return { parts, rest: 0 };
}

/** Rozdělí výšku `top`–`bottom` na části typu. */
export function partLevels(type: FootingType, top: number, bottom: number): PartLevels {
  if (type.shape === 'pad') return padLevels(type, top, bottom);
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
