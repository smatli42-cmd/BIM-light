// Půdorys, do kterého terén patří, a stopa stavby, pod kterou se vrstevnice nekreslí.
import { unionRings } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { allSlabs } from '../../slab/queries.ts';
import { allWallGeometry } from '../../wall/geometry.ts';
import { holeOf, type Hole } from './clip-line.ts';

/** Podlaží u země: podlaha nejblíž ±0,000 (při shodě vyšší). */
export function groundStorey(m: Model): Id | null {
  const all = Object.values(m.storeys);
  const near = all.sort((a, b) => Math.abs(a.elevation) - Math.abs(b.elevation) || b.elevation - a.elevation);
  return near[0]?.id ?? null;
}

/** Vnější obrysy stěn a desek podlaží (dvůr uprostřed domu patří k domu jako ve 3D). */
export function storeyFootprint(m: Model, storeyId: Id): Hole[] {
  const walls = [...allWallGeometry(m, storeyId).values()].flatMap((g) => g.outlines);
  const slabs = allSlabs(m)
    .filter((s) => s.storeyId === storeyId && s.variant.kind === 'main' && s.status !== 'demolished')
    .map((s) => s.outline);
  const rings: (readonly Vec2[])[] = [...walls, ...slabs];
  return rings.length ? unionRings(rings).map((p) => holeOf(p.outer)) : [];
}
