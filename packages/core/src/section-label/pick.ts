// Popisky, které výkres řezu a pohledu kreslí, a zásah myší do nich.
import type { Vec2 } from '../geometry/index.ts';
import { nearestOnPath } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sectionLabeling } from '../section/draw.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { SectionLabel } from './types.ts';

export const sectionLabelsOf = (m: Model, sectionId: Id): readonly SectionLabel[] =>
  m.sections[sectionId] ? sectionLabeling(m, sectionId).labels : [];

function distance(l: SectionLabel, p: Vec2): number {
  if (l.layout.areas.some((a) => pointInPolygon(p, a))) return 0;
  const edges = l.layout.areas.flatMap((a) =>
    a.map((start, i) => ({ kind: 'line' as const, start, end: a[(i + 1) % a.length] as Vec2 })),
  );
  return Math.min(Infinity, ...edges.map((e) => nearestOnPath(e, p).distance));
}

/** Popiska pod bodem výkresu (nejbližší do tolerance); null = žádná. */
export function sectionLabelAt(m: Model, sectionId: Id, p: Vec2, tol: number): SectionLabel | null {
  let best: { l: SectionLabel; d: number } | null = null;
  for (const l of sectionLabelsOf(m, sectionId)) {
    const d = distance(l, p);
    if (d <= tol && (!best || d < best.d)) best = { l, d };
  }
  return best?.l ?? null;
}
