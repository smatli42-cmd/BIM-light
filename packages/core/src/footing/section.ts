// Základy v řezu: tělesa ze společného výpočtu (foundation.ts) proříznutá svislou rovinou, šrafa materiálu části.
// Štěrk a podsyp desky ořízne u líce základu spojování řezaných kusů podle materiálů (section/joins.ts, návrh 3.7).
import { rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import { minus } from '../section/cut-minus.ts';
import type { Section, SectionRange } from '../section/types.ts';
import type { Slab } from '../slab/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { footingFacts, footingSubject } from './facts.ts';
import { foundation, type FootingBody, type FootingSolved } from './foundation.ts';
import { stairPadsIn } from './slab-cuts.ts';

export interface SectionFooting {
  readonly s: FootingSolved;
  readonly g: ElementGraphics;
}

/** Základy, které řez ukáže; `m` = celý model (skrytá stěna základ nezruší). */
export function sectionFootings(m: Model, view: Section): SectionFooting[] {
  return foundation(m).flatMap((s) => {
    if (s.footing.variant.kind !== 'main' || !viewShows(m, view, s.footing.id)) return [];
    if (!subjectState(m.display, view, footingSubject(m, s.footing)).visible) return [];
    const g = resolveGraphics(m.display, view, footingFacts(m, s.footing));
    return g.effect.visible ? [{ s, g }] : [];
  });
}

const rings = (b: FootingBody) => b.shape.flatMap((p) => [p.outer, ...p.holes]);

/** Řezané kusy základu: jeden na materiál části a úsek čáry řezu. */
export function footingCut(s: FootingSolved, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  return s.type.parts.flatMap((part) => {
    const boxes = s.bodies
      .filter((b) => b.part === part)
      .flatMap((b) => lineIntervals(f, rings(b)).map(([u0, u1]) => rect(u0, b.z0, u1, b.z1)));
    return unionRings(boxes).flatMap((shape): CutPiece[] => {
      const shapes = cropToRange([shape], range);
      if (!shapes.length) return [];
      const us = shape.outer.map((p) => p.x);
      const zs = shape.outer.map((p) => p.y);
      const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
      return [
        {
          elementId: s.footing.id,
          materialId: part.materialId,
          core: true,
          shapes,
          band: horizontal(Math.min(...us), Math.max(...us), z0, z1 - z0),
        },
      ];
    });
  });
}

/** Řezaná deska bez patek schodiště, které jí procházejí (stejně jako výkaz a 3D, slab-cuts.ts). */
export function withoutStairPads(
  m: Model,
  slab: Slab,
  f: SectionFrame,
  pieces: readonly CutPiece[],
): readonly CutPiece[] {
  const boxes = pieces.length
    ? stairPadsIn(m, slab).flatMap((p) =>
        lineIntervals(f, [p.outline]).map(([u0, u1]) => rect(u0, p.bottom, u1, p.top)),
      )
    : [];
  return boxes.length ? minus(pieces, boxes) : pieces;
}

/** Základ za rovinou řezu do hloubky pohledu: obdélníky těles s nejbližší hloubkou. */
export function footingProjection(
  s: FootingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const part = f.parts[0];
  if (!part) return [];
  const seen = s.bodies.flatMap((b) => {
    const pts = rings(b)
      .flat()
      .map((p) => toFrame(f, p));
    const ds = pts.map((p) => p.d - part.d0);
    if (Math.min(...ds) < 0 || Math.min(...ds) > f.depth) return [];
    const us = pts.map((p) => p.u);
    const u0 = Math.max(part.u0, Math.min(...us));
    const u1 = Math.min(part.u1, Math.max(...us));
    return u1 > u0 ? [{ box: rect(u0, b.z0, u1, b.z1), depth: Math.min(...ds) }] : [];
  });
  if (!seen.length) return [];
  const shapes: PlanePolygon[] = cropToRange(unionRings(seen.map((x) => x.box)), range);
  return shapes.length
    ? [{ elementId: s.footing.id, depth: Math.min(...seen.map((x) => x.depth)), shapes }]
    : [];
}
