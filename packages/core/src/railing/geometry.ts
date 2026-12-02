// Spočítané zábradlí (základ 4): trasa z hostitelů, volná hloubka, výška (zadaná, nebo podle ČSN 74 3305)
// a díly. Jedna funkce pro dotazy, kontroly, kresbu, řez, 3D a IFC.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { freeDepth, requiredHeight } from './depth.ts';
import { railingParts, type RailingParts } from './parts.ts';
import { pathLengths, railingPath, railingPieces, type RailPiece } from './path.ts';
import { RAILING_RULES_LIBRARY } from './library.ts';
import type { Railing, RailingRules, RailingType } from './types.ts';

export interface RailingGeometry {
  readonly type: RailingType;
  readonly rules: RailingRules;
  readonly pieces: readonly RailPiece[];
  /** Spodek trasy (3D, z = nášlap / přední hrany stupňů). */
  readonly path: readonly Vec3[];
  /** Největší volná hloubka pod trasou (mm). */
  readonly depth: number;
  /** Výška podle ČSN 74 3305 z volné hloubky. */
  readonly requiredHeight: number;
  /** Použitá výška madla (zadaná, nebo požadovaná). */
  readonly height: number;
  readonly lengths: { readonly plan: number; readonly real: number };
  readonly parts: RailingParts;
}

const sloped = (pc: RailPiece | undefined, end: 'start' | 'end'): boolean => {
  if (!pc?.stair) return false;
  const p = pc.points;
  const [a, b] = end === 'start' ? [p[0], p[1]] : [p[p.length - 2], p[p.length - 1]];
  return !!a && !!b && Math.abs(b.z - a.z) > 1;
};

/** Geometrie zábradlí, nebo text chyby (neznámý typ, chybějící hostitel). */
export function railingGeometry(model: Model, r: Railing): RailingGeometry | string {
  const type = model.railingTypes?.[r.typeId];
  if (!type) return `Typ zábradlí ${r.typeId} neexistuje`;
  const rules = model.railingRules?.[r.rulesId] ?? { ...RAILING_RULES_LIBRARY, id: '' };
  const pieces = railingPieces(model, r);
  if (typeof pieces === 'string') return pieces;
  const path = railingPath(pieces);
  if (path.length < 2) return 'Trasa zábradlí potřebuje aspoň 2 body';
  const depth = freeDepth(model, pieces);
  const req = requiredHeight(rules, depth);
  const height = r.height ?? req;
  const ends: [boolean, boolean] = [sloped(pieces[0], 'start'), sloped(pieces[pieces.length - 1], 'end')];
  return {
    type,
    rules,
    pieces,
    path,
    depth,
    requiredHeight: req,
    height,
    lengths: pathLengths(path),
    parts: railingParts(path, height, type, ends),
  };
}

export const allRailings = (model: Model): Railing[] => Object.values(model.railings ?? {});

/** Zábradlí hostovaná na schodišti. */
export const stairRailings = (model: Model, stairId: string): Railing[] =>
  allRailings(model).filter((r) => r.segments.some((s) => s.kind === 'stair' && s.stairId === stairId));
