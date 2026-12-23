// Typ bez skladby rozložený na díly (docs/maketa-editor-typu-ostatni.md 2.6): stejné rozměry, jaké kreslí dosavadní
// konstrukce (solids.ts, solids-assembled.ts), jen jako seznam dílů. Editor typů z nich dělá řádky, příkaz
// stairType.splitParts jimi typ převede na skladbu.
import { ASSEMBLED_DEFAULTS } from '../solids-assembled.ts';
import type { StairStructure, StairType } from '../types.ts';
import { assemblyFromLibrary } from './library.ts';
import {
  defaultPart,
  isLandingOnly,
  partsOfKind,
  type StairBodyPart,
  type StairPart,
  type StairPartKind,
  type StairRiserPart,
  type StairStringerPart,
  type StairTreadPart,
} from './types.ts';
import type { Model } from '../../model/types.ts';

function stringerOf(t: StairType): StairStringerPart {
  const { stringers: s, structure, landing } = t;
  const side = structure === 'stringers';
  return {
    ...(defaultPart('stringer', 'stringer') as StairStringerPart),
    name: side ? 'Schodnice po stranách' : 'Schodnice pod stupni',
    materialId: s.materialId,
    landings: landing === 'frame',
    position: side ? 'side' : 'under',
    count: side || s.layout === 'sides' ? 2 : 1,
    offset: s.inset,
    width: s.width,
    depth: s.depth,
    above: ASSEMBLED_DEFAULTS.above,
    shape: side ? 'straight' : s.shape,
  };
}

function bodyOf(t: StairType): StairBodyPart {
  return {
    ...(defaultPart('body', 'body') as StairBodyPart),
    name: 'Těleso',
    thickness: t.slabThickness,
  };
}

/** Deska podesty u konstrukce, která nemá těleso; ramena se jí netýkají. */
const plateOf = (t: StairType): StairBodyPart => ({
  ...bodyOf(t),
  ...{ id: 'podesta', name: 'Podesta', materialId: t.materialId, flights: [], landings: true },
});

/** Díly, které odpovídají konstrukci typu bez skladby. */
export function partsOfType(t: StairType): StairPart[] {
  if (t.structure === 'slab') return [bodyOf(t)];
  const { treads } = t;
  const plate = t.landing === 'slab';
  const tread: StairTreadPart = {
    ...(defaultPart('tread', 'tread') as StairTreadPart),
    name: 'Stupnice',
    materialId: treads.materialId,
    thickness: treads.thickness > 0 ? treads.thickness : ASSEMBLED_DEFAULTS.tread,
    nosing: treads.nosing,
    // Deska podesty sahá až k pochozí úrovni, stupnice na ni nepokračuje.
    landings: !plate,
  };
  const riser: StairRiserPart = {
    ...(defaultPart('riser', 'riser') as StairRiserPart),
    name: 'Podstupnice',
    materialId: treads.materialId,
    thickness: ASSEMBLED_DEFAULTS.riser,
  };
  return [
    ...(t.structure === 'cantilever' ? [] : [stringerOf(t)]),
    tread,
    ...(treads.open ? [] : [riser]),
    ...(plate ? [plateOf(t)] : []),
  ];
}

export const hasAssembly = (t: Pick<StairType, 'assembly'>): boolean => !!t.assembly?.parts.length;

/** Díly typu k zobrazení: skladba, nebo rozložená konstrukce typu bez skladby (podestu má typ jako vlastní pole). */
export const typeParts = (t: StairType): readonly StairPart[] =>
  t.assembly?.parts.length ? t.assembly.parts : partsOfType(t).filter((p) => !isLandingOnly(p));

/** Volný klíč nového dílu: tread, pak tread-2… */
export function freePartId(parts: readonly StairPart[], kind: StairPartKind): string {
  const used = new Set(parts.map((p) => p.id));
  if (!used.has(kind)) return kind;
  let i = 2;
  while (used.has(`${kind}-${i}`)) i++;
  return `${kind}-${i}`;
}

const libPart = (m: Model, key: string, kind: StairPartKind): StairPart[] =>
  assemblyFromLibrary(m, key)?.parts.filter((p) => p.kind === kind) ?? [];

/**
 * Skladba s jinou nosnou konstrukcí: vymění se jen nosné díly, stupnice a podstupnice zůstanou (chybějící stupnice
 * se u konstrukce bez tělesa doplní). Schodnice, která jen změní polohu, si nechá materiál i tloušťku.
 */
export function partsWithStructure(
  m: Model,
  parts: readonly StairPart[],
  structure: StairStructure,
): StairPart[] {
  const plates = parts.filter(isLandingOnly);
  const covers = parts.filter((p) => p.kind === 'tread' || p.kind === 'riser');
  const treads = covers.some((p) => p.kind === 'tread')
    ? covers
    : [...libPart(m, 'bocnice', 'tread'), ...covers];
  if (structure === 'slab') {
    const body = parts.filter((p) => p.kind === 'body' && !isLandingOnly(p));
    return [...(body.length ? body : libPart(m, 'zb-deska', 'body')), ...covers];
  }
  if (structure === 'cantilever') return [...treads, ...plates];
  const position = structure === 'stringers' ? 'side' : 'under';
  const have = partsOfKind(parts, 'stringer');
  const same = have.filter((p) => p.position === position);
  if (same.length) return [...same, ...treads, ...plates];
  const lib = libPart(m, structure === 'stringers' ? 'bocnice' : 'stredove-pasy', 'stringer');
  const old = have[0];
  const moved = lib.map((p) => ({
    ...p,
    ...(old && { materialId: old.materialId, width: old.width, foot: old.foot, head: old.head }),
    ...(plates.length && { landings: false }),
  })) as StairPart[];
  return [...moved, ...treads, ...plates];
}
