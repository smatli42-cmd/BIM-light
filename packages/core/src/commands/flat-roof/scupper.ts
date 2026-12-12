// Pojistný přepad ploché střechy (STAV-plocha-strecha P3, bod 2; Rozhodl Code P3-2): otvor v atice s výplní
// chrlič (základ 19 – otvor v hostiteli). Bez zadaného bodu se osadí do nejnižšího místa povrchu střechy
// podél atiky, spodní hrana `above` nad povrchem (výchozí 50 mm).
import { pathLength, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings } from '../../model/update.ts';
import { lengthAt } from '../../opening/along.ts';
import { DEFAULT_OPENING, type Opening } from '../../opening/types.ts';
import { slabDrainSurface, slabTopAt } from '../../flat-roof/slab.ts';
import { wallParapetEdges, type ParapetEdge } from '../../parapet/find.ts';
import { wallHeight } from '../../wall-height/resolve.ts';
import { wallOf } from '../lookup.ts';
import { assertOpenings } from '../opening/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Výchozí přepad (Rozhodl Code P3-2): 200 × 100, 50 mm nad povrchem, vyložení chrliče 150. */
export const DEFAULT_SCUPPER = { width: 200, height: 100, above: 50, projection: 150 } as const;

/**
 * Nejnižší bod povrchu střechy podél atiky (u rovného nejnižšího úseku jeho střed), nebo bod nejblíž `near`;
 * a výška povrchu v něm.
 */
function lowestAt(model: Model, edges: readonly ParapetEdge[], near?: Vec2): { p: Vec2; z: number } {
  const surfaces = new Map(edges.map((e) => [e.slab.id, slabDrainSurface(model, e.slab)]));
  const pts = edges.flatMap((e) => {
    const n = Math.max(2, Math.ceil(Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) / 100));
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = { x: e.a.x + ((e.b.x - e.a.x) * i) / n, y: e.a.y + ((e.b.y - e.a.y) * i) / n };
      return { p, z: slabTopAt(model, e.slab, p, surfaces.get(e.slab.id) ?? null) };
    });
  });
  if (near) {
    const d = (q: { p: Vec2 }) => Math.hypot(q.p.x - near.x, q.p.y - near.y);
    return pts.reduce((b, q) => (d(q) < d(b) - 1e-6 ? q : b));
  }
  // Rovný nejnižší úsek (úžlabí podél atiky): přepad doprostřed úseku.
  const min = Math.min(...pts.map((q) => q.z));
  const low = pts.filter((q) => q.z <= min + 0.5);
  return low[Math.floor(low.length / 2)] as { p: Vec2; z: number };
}

export interface ScupperPlaceParams {
  wallId: Id;
  point?: Vec2;
  width?: number;
  height?: number;
  above?: number;
  projection?: number;
}

export const scupperPlace = defineCommand<ScupperPlaceParams>({
  name: 'scupper.place',
  label: 'Pojistný přepad',
  description:
    'Osadí do atiky ploché střechy (stěna, na kterou je navázaná hrana desky s funkcí Střecha) pojistný ' +
    'přepad = průchozí otvor s výplní chrlič. Bez point v nejnižším místě povrchu podél atiky, jinak u bodu ' +
    'point. width × height (výchozí 200 × 100 mm), above = spodní hrana nad povrchem střechy (výchozí 50), ' +
    'projection = vyložení chrliče před líc (výchozí 150). Velikost a polohu pak mění opening.update.',
  group: 'Plochá střecha',
  params: S.object(
    {
      wallId: S.id,
      point: S.point,
      width: S.number('šířka (mm)', { exclusiveMinimum: 0 }),
      height: S.number('výška (mm)', { exclusiveMinimum: 0 }),
      above: S.number('spodní hrana nad povrchem střechy (mm)', { minimum: 0 }),
      projection: S.number('vyložení chrliče (mm)', { minimum: 0 }),
    },
    ['wallId'],
  ),
  run(model, p, ctx) {
    const wall = wallOf(model, p.wallId);
    const edges = wallParapetEdges(model, wall.id);
    if (!edges.length) fail('invalid', 'Stěna není atikou ploché střechy (hrana desky s funkcí Střecha)');
    const low = lowestAt(model, edges, p.point);
    const width = p.width ?? DEFAULT_SCUPPER.width;
    const len = pathLength(wall.path);
    const offset = Math.min(Math.max(0, lengthAt(wall.path, low.p) - width / 2), Math.max(0, len - width));
    const sill = low.z + (p.above ?? DEFAULT_SCUPPER.above) - wallHeight(model, wall).bottom;
    const opening: Opening = {
      id: ctx.newId(),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: wall.discipline,
      status: wall.status,
      variant: ctx.variant,
      storeyId: wall.storeyId,
      hostId: wall.id,
      offset,
      width,
      height: p.height ?? DEFAULT_SCUPPER.height,
      sill: Math.round(sill * 10) / 10,
      kind: 'through',
      depth: DEFAULT_OPENING.depth,
      side: 'ref',
      profile: { kind: 'rect' },
      scupper: { projection: p.projection ?? DEFAULT_SCUPPER.projection },
    };
    return { model: assertOpenings(putOpenings(model, [opening]), [opening.id]), created: [opening.id] };
  },
});
