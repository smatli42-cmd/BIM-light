// Spočítané zábradlí (základ 4): trasa z hostitelů, volná hloubka, výška (zadaná, nebo podle ČSN 74 3305)
// a díly. Jedna funkce pro dotazy, kontroly, kresbu, řez, 3D a IFC.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { freeDepth, requiredHeight } from './depth.ts';
import { railingParts, type PostPlan, type RailingParts } from './parts.ts';
import { stairSurfaceZ, stairTreadPosts } from './stair-posts.ts';
import { PathStations } from './station.ts';
import { pathLengths, railingPath, railingPieces, railOffset, type RailPiece } from './path.ts';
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

/** Sloupky na stupních schodišťových úseků a nášlap / podesta pod ostatními sloupky (stair-posts.ts). */
export function postPlan(
  model: Model,
  pieces: readonly RailPiece[],
  path: readonly Vec3[],
  r: Railing,
  type: RailingType,
): PostPlan {
  const st = new PathStations(path);
  const hosts = pieces.flatMap((pc) => (pc.host ? [pc.host] : []));
  const fixed: { s: number; z: number }[] = [];
  const sloped: [number, number][] = [];
  for (const h of hosts) {
    const posts = stairTreadPosts(
      h.g,
      h.width,
      h.side,
      railOffset(model, r),
      type.posts.onTread,
      type.posts.spacing,
    );
    const ss = posts.map((p) => st.locate(p.p));
    posts.forEach((p, i) => fixed.push({ s: ss[i] as number, z: p.z }));
    // Rameno ± půl stupně: začátek a konec trasy na rameni sloupek nedostanou (stojí na stupních).
    const b = h.g.steps.tread;
    for (const run of h.g.layout.runs) {
      const end = {
        x: run.start.x + run.dir.x * run.treads * b,
        y: run.start.y + run.dir.y * run.treads * b,
      };
      const [s0, s1] = [st.locate(run.start), st.locate(end)].sort((x, y) => x - y) as [number, number];
      sloped.push([s0 - b / 2, s1 + b / 2]);
    }
  }
  const surface = (p: { x: number; y: number }) => {
    for (const h of hosts) {
      const z = stairSurfaceZ(h.g, h.width, p);
      if (z !== null) return z;
    }
    return null;
  };
  return { fixed, sloped, surface };
}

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
    parts: railingParts(path, height, type, ends, postPlan(model, pieces, path, r, type)),
  };
}

export const allRailings = (model: Model): Railing[] => Object.values(model.railings ?? {});

/** Zábradlí hostovaná na schodišti. */
export const stairRailings = (model: Model, stairId: string): Railing[] =>
  allRailings(model).filter((r) => r.segments.some((s) => s.kind === 'stair' && s.stairId === stairId));
