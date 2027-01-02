// Výška střechy, kterou řez neřeže (přání z praxe 2. 1. 2027; Revit Spot Elevation na viditelnou hranu): hřeben a nejnižší
// hrana okapu jako horní a spodní hrana prvku, okap a šikmá hrana štítu jako horní a spodní líc v místě kóty.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry, type RoofPlane } from '../roof/planes.ts';
import { findRoof, roofLayers } from '../roof/queries.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import { drawnModel } from '../section/drawn-model.ts';
import { effectiveFrame, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { lineZ } from '../section-dim/line.ts';
import { roofLines } from '../section-dim/roof-lines.ts';
import type { LevelRef } from './types.ts';
import type { LevelTarget } from './targets.ts';

/** Tělesa jedné roviny střechy: vrcholy a nejnižší místo horního líce (hrana krytiny na okapu). */
interface PlaneBody {
  readonly plane: RoofPlane;
  readonly points: readonly Vec3[];
  readonly low: number;
  readonly high: number;
  readonly eaveTop: number;
}

const bodies = modelMemo(
  () => '',
  () => new Map<Id, readonly PlaneBody[]>(),
);

function build(m: Model, id: Id): readonly PlaneBody[] {
  const roof = findRoof(m, id);
  if (!roof) return [];
  const geo = roofGeometry(m, roof);
  const solids = roofSolidsCut(m, roof, geo);
  const last = roofLayers(m, roof).length - 1;
  return geo.planes.flatMap((plane): PlaneBody[] => {
    const own = solids.filter((x) => x.plane === plane.edge && x.layer >= 0);
    const points = own.flatMap((x) => [...x.bottom, ...x.top]);
    const top = own.filter((x) => x.layer === last).flatMap((x) => x.top);
    if (!points.length || !top.length) return [];
    const zs = points.map((p) => p.z);
    const eaveTop = Math.min(...top.map((p) => p.z));
    return [{ plane, points, low: Math.min(...zs), high: Math.max(...zs), eaveTop }];
  });
}

function planeBodies(given: Model, id: Id): readonly PlaneBody[] {
  const m = drawnModel(given);
  const known = bodies(m);
  let hit = known.get(id);
  if (!hit) known.set(id, (hit = build(m, id)));
  return hit;
}

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Nejvyšší místo střechy (hřeben) nebo nejnižší hrana skladby na okapu; null = střecha nemá těleso. */
export function roofLevel(m: Model, id: Id, edge: 'top' | 'bottom'): number | null {
  const list = planeBodies(m, id);
  if (!list.length) return null;
  return tenth(edge === 'top' ? Math.max(...list.map((b) => b.high)) : Math.min(...list.map((b) => b.low)));
}

interface Seen {
  readonly u0: number;
  readonly u1: number;
  readonly depth: number;
}

/** Hrana za rovinou řezu do hloubky pohledu: rozsah po výkrese a nejmenší hloubka; null = vidět není. */
function seenSpan(f: SectionFrame, pts: readonly Vec3[]): Seen | null {
  const at = pts.map((p) => toFrame(f, p));
  const [d0, d1] = [Math.min(...at.map((p) => p.d)), Math.max(...at.map((p) => p.d))];
  const [a, b] = [Math.min(...at.map((p) => p.u)), Math.max(...at.map((p) => p.u))];
  for (const part of f.parts) {
    const [u0, u1] = [Math.max(a, part.u0), Math.min(b, part.u1)];
    if (u1 < u0 || d1 < part.d0 - 1 || d0 > part.d0 + f.depth) continue;
    return { u0, u1, depth: Math.max(0, d0 - part.d0) };
  }
  return null;
}

/** Okapy střechy viděné zepředu, nejbližší první. */
function seenEaves(m: Model, s: Section, id: Id): (Seen & { readonly body: PlaneBody })[] {
  const f = effectiveFrame(m.sectionPresets, s);
  return planeBodies(m, id)
    .flatMap((body) => {
      const { polygon, bounds } = body.plane;
      const k = bounds.findIndex((b) => b.kind === 'eave');
      const [a, b] = [polygon[k], polygon[(k + 1) % polygon.length]];
      const span = a && b ? seenSpan(f, [a, b]) : null;
      return span && span.u1 - span.u0 > 1 ? [{ ...span, body }] : [];
    })
    .sort((a, b) => a.depth - b.depth);
}

/**
 * Výška horního (`boundary` 0) nebo spodního líce střechy v pohledu v místě `u`: okap viděný zepředu, jinak šikmá hrana
 * roviny viděné z boku. Ostatní hranice vrstev v pohledu vidět nejsou.
 */
export function seenRoofZ(m: Model, s: Section, id: Id, boundary: number, u: number): number | null {
  const roof = findRoof(m, id);
  if (!roof || (boundary !== 0 && boundary !== roofLayers(m, roof).length)) return null;
  const eave = seenEaves(m, s, id).find((e) => u > e.u0 - 1 && u < e.u1 + 1);
  if (eave) return tenth(boundary === 0 ? eave.body.eaveTop : eave.body.low);
  const zs = roofLines(m, s)
    .filter((l) => l.seen && l.elementId === id && l.boundary === boundary)
    .filter((l) => u > l.a.x - 1 && u < l.b.x + 1)
    .map((l) => lineZ(l, u));
  return zs.length ? tenth(Math.max(...zs)) : null;
}

/** Hřeben a nejnižší hrana okapu: v řezu je každá tam, kde je vidět. */
function extremes(m: Model, f: SectionFrame, elementId: Id): LevelTarget[] {
  return (['top', 'bottom'] as const).flatMap((edge) => {
    const z = roofLevel(m, elementId, edge);
    if (z === null) return [];
    const ref: LevelRef = { kind: 'edge', elementId, edge };
    return planeBodies(m, elementId).flatMap((b): LevelTarget[] => {
      const span = seenSpan(
        f,
        b.points.filter((p) => Math.abs(p.z - z) < 1),
      );
      return span ? [{ ref, z, u0: span.u0, u1: span.u1, fresh: true }] : [];
    });
  });
}

/** Cíle výškové kóty na střeše `id` mimo řezané hranice; `cutAt` = je tu v místě `u` střecha řezaná? */
export function seenRoofTargets(
  m: Model,
  s: Section,
  elementId: Id,
  cutAt: (u: number, boundary: number) => boolean,
): LevelTarget[] {
  const f = effectiveFrame(m.sectionPresets, s);
  const roof = findRoof(m, elementId);
  if (!roof) return [];
  const faces = [0, roofLayers(m, roof).length];
  const spans = [
    ...seenEaves(m, s, elementId),
    ...roofLines(m, s)
      .filter((l) => l.seen && l.elementId === elementId && l.boundary === 0)
      .map((l) => ({ u0: l.a.x, u1: l.b.x })),
  ];
  const lines = spans.flatMap(({ u0, u1 }) =>
    faces.flatMap((boundary): LevelTarget[] => {
      const zAt = (u: number) => (cutAt(u, boundary) ? null : seenRoofZ(m, s, elementId, boundary, u));
      const z = zAt((u0 + u1) / 2);
      const ref: LevelRef = { kind: 'layer', elementId, boundary };
      return z === null ? [] : [{ ref, z, u0: Math.ceil(u0), u1: Math.floor(u1), zAt, fresh: true }];
    }),
  );
  return [...lines, ...extremes(m, f, elementId)];
}
