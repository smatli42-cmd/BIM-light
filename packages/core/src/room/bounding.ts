// Co místnost ohraničuje (prvky stavby 9): stěny, které protnou výšku hledání hranic nad podlažím
// místnosti (i stěna z podlaží pod, která jde přes dvě podlaží), ve stavu, který k místnosti patří
// (nová místnost nevidí bouranou stěnu, stávající nevidí novou), hlavní model nebo varianta místnosti.
// Výklenky (niky) se ze stěn vyříznou, jen když splní ČSN 73 4301: k podlaze, hloubka ≥ 0,30 m a světlá
// výška ≥ 2,00 m.
import { usableModel } from '../draw-guard/drawable.ts';
import { offsetPath, pathLength, pointAt, tessellate, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model, Status, VariantRef } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { MAX_BUILDUP } from '../wall-height/base-slab.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { floorSolids, footLevel } from './hanging.ts';
import { NICHE_MIN_DEPTH, NICHE_MIN_HEIGHT, ROOM_BOUNDARY_HEIGHT } from './types.ts';
import { fracAt } from '../wall/taper.ts';
import { wallSection } from '../wall/queries.ts';

/** Stavy stěn, které ohraničují místnost daného stavu. */
export const boundingStatuses = (s: Status): readonly Status[] =>
  s === 'new' ? ['existing', 'new'] : ['existing', 'demolished'];

const sameVariant = (w: VariantRef, r: VariantRef) =>
  w.kind === 'main' || (r.kind === 'variant' && w.setId === r.setId && w.variantId === r.variantId);

/**
 * Může stěna jiného podlaží protnout výšku `at`? Spodek sjede nejvýš o skladbu podlahy (MAX_BUILDUP) a vršek
 * bez střechy se jen zkracuje, takže většinu stěn vyřadí vazba na podlaží bez výpočtu desek a střech
 * (fronta 01-7).
 */
function mayReach(model: Model, w: Wall, at: number): boolean {
  const h = resolveHeight(model, w.height);
  if (h.bottom - MAX_BUILDUP > at) return false;
  return !!w.roofAttach || !!w.roofBase || h.top > at;
}

/** Stěny kolem místností podlaží: každá místnost se na ně ptá několikrát a prochází se kvůli nim celý dům. */
const known = recentModels<readonly Wall[]>();

export function boundingWalls(model: Model, storeyId: Id, status: Status, variant: VariantRef): Wall[] {
  const all = known(model);
  const key = `${storeyId}|${status}|${JSON.stringify(variant)}`;
  const walls = all.get(key) ?? findWalls(model, storeyId, status, variant);
  all.set(key, walls);
  return [...walls];
}

function findWalls(model: Model, storeyId: Id, status: Status, variant: VariantRef): readonly Wall[] {
  countWork('boundingWalls');
  const storey = model.storeys[storeyId];
  if (!storey) return [];
  const at = storey.elevation + ROOM_BOUNDARY_HEIGHT;
  const statuses = boundingStatuses(status);
  return allWalls(usableModel(model)).filter((w) => {
    if (!statuses.includes(w.status) || !sameVariant(w.variant, variant)) return false;
    if (w.storeyId === storeyId) return true;
    try {
      if (!mayReach(model, w, at)) return false;
      const h = wallHeight(model, w);
      return h.bottom <= at && h.top > at;
    } catch {
      return false;
    }
  });
}

/**
 * Sahá otvor až k podlaze podlaží `storeyId`? Uložený parapet se měří od paty stěny, která může stát níž
 * (o skladbu podlahy) nebo jít přes víc podlaží – rozhoduje proto skutečná výška.
 */
export function atFloor(model: Model, o: Opening, storeyId: Id): boolean {
  const w = findWall(model, o.hostId);
  const floor = model.storeys[storeyId]?.elevation;
  if (!w || floor === undefined) return false;
  const lv = openingLevels(model, o, w);
  return lv.bottom <= floor + 1 && lv.bottom >= floor - MAX_BUILDUP && lv.top > floor + MAX_BUILDUP;
}

/** Započítá se výklenek do plochy místnosti? (ČSN 73 4301, prvky stavby 9) */
export const nicheCounts = (model: Model, o: Opening, storeyId: Id): boolean =>
  o.kind === 'niche' &&
  atFloor(model, o, storeyId) &&
  o.depth >= NICHE_MIN_DEPTH &&
  o.height >= NICHE_MIN_HEIGHT;

/** Body křivky mezi poměry délky t0..t1. */
export function subPath(p: Path, t0: number, t1: number): Vec2[] {
  const n = p.kind === 'arc' ? Math.max(2, tessellate(p).length) : 2;
  return Array.from({ length: n }, (_, i) => pointAt(p, t0 + ((t1 - t0) * i) / (n - 1)));
}

/** Půdorys výklenku: pruh od líce do hloubky po délce otvoru. */
export function nicheOutline(model: Model, w: Wall, o: Opening): Vec2[] {
  const sec = wallSection(model, w, undefined, fracAt(w, o.offset + o.width / 2));
  const face = sec.faces[o.side];
  const into = Math.sign(sec.faces.axis - face) || 1;
  const len = pathLength(w.path) || 1;
  const [t0, t1] = [o.offset / len, (o.offset + o.width) / len];
  const outer = subPath(offsetPath(w.path, face), t0, t1);
  const inner = subPath(
    offsetPath(w.path, face + into * Math.min(o.depth, Math.abs(sec.faces.ref - sec.faces.opp))),
    t0,
    t1,
  );
  return [...outer, ...inner.reverse()];
}

export interface BoundingShapes {
  /** Obrysy stěn (sjednocení vrstev po napojení, bez otvorů) tam, kde dosahují k podlaze (hanging.ts). */
  readonly solids: readonly (readonly Vec2[])[];
  /** Započítané výklenky (vyříznou se ze stěn). */
  readonly voids: readonly (readonly Vec2[])[];
  readonly niches: readonly Id[];
}

/** Obrysy stěn (sjednocení vrstev po napojení, bez otvorů). */
export const wallSolids = (model: Model, walls: readonly Wall[]): readonly (readonly Vec2[])[] =>
  walls.flatMap((w) => wallGeometry(model, w, Number.NEGATIVE_INFINITY).outlines);

export function boundingShapes(
  model: Model,
  walls: readonly Wall[],
  storeyId: Id,
  floorOffset = 0,
  /** Model, ze kterého se bere geometrie stěny (fáze místnosti, phase-model.ts). */
  modelOf?: (wallId: Id) => Model,
): BoundingShapes {
  const ids = new Set(walls.map((w) => w.id));
  const niches = Object.values(model.openings).filter(
    (o) => ids.has(o.hostId) && nicheCounts(model, o, storeyId),
  );
  const byId = new Map(walls.map((w) => [w.id, w]));
  return {
    solids: floorSolids(model, walls, footLevel(model, storeyId, floorOffset), modelOf),
    voids: niches.map((o) => nicheOutline(model, byId.get(o.hostId) as Wall, o)),
    niches: niches.map((o) => o.id),
  };
}
