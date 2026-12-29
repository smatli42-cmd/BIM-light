// Obrys místnosti ze stěn (prvky stavby 9): smyčky volného prostoru mezi líci stěn, ostrovy a započítané
// výklenky. Bez výšky – tu dodává geometry.ts a podhled (ceiling/), které z obrysu vycházejí.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { ByInputs } from '../memo/by-inputs.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { freeSpaceLoops } from './arrangement.ts';
import { boxed, insideAny, insideBoxed, type Boxed } from './boxed.ts';
import { boundingShapes, boundingWalls } from './bounding.ts';
import { phaseModel } from './phase-model.ts';
import type { Room, RoomState } from './types.ts';

export interface RoomShape {
  readonly state: RoomState;
  /** Obrys proti směru hodin (prázdný u neuzavřené místnosti). */
  readonly outline: readonly Vec2[];
  /** Ostrovy uvnitř (svislé konstrukce, které se odečtou). */
  readonly holes: readonly (readonly Vec2[])[];
  /** Výklenky (otvory typu nika), které se započítaly do plochy. */
  readonly niches: readonly Id[];
}

/** Smyčka hranice s plochou a obálkou (spočítá se jednou pro všechny místnosti prostoru). */
interface Loop extends Boxed {
  readonly points: Vec2[];
  readonly area: number;
}

interface Spaces {
  readonly loops: readonly Loop[];
  readonly solids: readonly Boxed[];
  readonly voids: readonly (readonly Vec2[])[];
  readonly niches: readonly Id[];
  /** Tvary místností podle bodu uvnitř. */
  readonly shapes: Map<string, RoomShape>;
}

const cache = new WeakMap<Model, Map<string, Spaces>>();
/** Hranice podlaží, které se nezměnilo: obrysy jeho stěn jsou tytéž objekty i v novém modelu. */
const known = new ByInputs<Spaces>();

function spaces(model: Model, r: Room): Spaces {
  const key = `${r.storeyId}|${r.floorOffset ?? 0}|${r.status}|${JSON.stringify(r.variant)}`;
  const m = cache.get(model) ?? new Map<string, Spaces>();
  cache.set(model, m);
  const hit = m.get(key);
  if (hit) return hit;
  const walls = boundingWalls(model, r.storeyId, r.status, r.variant);
  const shapes = boundingShapes(model, walls, r.storeyId, r.floorOffset, phaseModel(model, r.status));
  const inputs = [...shapes.solids, null, ...shapes.voids, null, ...shapes.niches];
  const s = known.take(key, inputs, (): Spaces => ({
    voids: shapes.voids,
    niches: shapes.niches,
    solids: shapes.solids.map(boxed),
    loops: freeSpaceLoops(shapes.solids, shapes.voids).map((points): Loop => ({
      ...boxed(points),
      points,
      area: signedArea(points),
    })),
    shapes: new Map(),
  }));
  m.set(key, s);
  return s;
}

/** Nejmenší obrys místnosti (smyčka proti směru hodin), který obsahuje bod. */
function enclosing(loops: readonly Loop[], p: Vec2): Vec2[] | undefined {
  return loops.filter((l) => l.area > 0 && insideBoxed(p, l)).sort((a, b) => a.area - b.area)[0]?.points;
}

/** Bod těsně vedle první hrany ostrova (uvnitř ostrova by ležel v konstrukci). */
function probe(hole: readonly Vec2[]): Vec2 {
  const a = hole[0] as Vec2;
  const b = hole[1] as Vec2;
  return { x: (a.x + b.x) / 2 - (b.y - a.y) * 1e-4, y: (a.y + b.y) / 2 + (b.x - a.x) * 1e-4 };
}

/** Obrys a ostrovy místnosti ze stěn (nebo ruční obrys). */
export function roomShape(model: Model, r: Room): RoomShape {
  if (r.manualOutline) return { state: 'ok', outline: r.manualOutline, holes: [], niches: [] };
  const s = spaces(model, r);
  const key = `${r.seed.x},${r.seed.y}`;
  const shape = s.shapes.get(key) ?? shapeAt(s, r);
  s.shapes.set(key, shape);
  return shape;
}

function shapeAt(s: Spaces, r: Room): RoomShape {
  const inSolid = insideAny(r.seed, s.solids) && !s.voids.some((v) => pointInPolygon(r.seed, v));
  if (inSolid) return { state: 'in-wall', outline: [], holes: [], niches: [] };
  const outline = enclosing(s.loops, r.seed);
  if (!outline) return { state: 'not-enclosed', outline: [], holes: [], niches: [] };
  const holes = s.loops
    .filter((l) => l.area < 0 && enclosing(s.loops, probe(l.points)) === outline)
    .map((l) => l.points);
  const niches = s.niches.filter((_, i) =>
    (s.voids[i] ?? []).some((p) => pointInPolygon(p, outline) || onLoop(p, outline)),
  );
  return { state: 'ok', outline, holes, niches };
}

const onLoop = (p: Vec2, loop: readonly Vec2[]) => loop.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.5);
