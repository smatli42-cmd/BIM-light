// Základy v řezu: tělesa ze společného výpočtu (foundation.ts) proříznutá svislou rovinou, šrafa materiálu části.
// Štěrk a podsyp desky ořízne u líce základu spojování řezaných kusů podle materiálů (section/joins.ts, návrh 3.7).
import { difference, rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt } from '../opening/along.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import { minus } from '../section/cut-minus.ts';
import type { Section, SectionRange } from '../section/types.ts';
import type { Slab } from '../slab/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { coverParts } from './cover.ts';
import { footingFacts, footingSubject } from './facts.ts';
import { foundation, type FootingBody, type FootingSolved } from './foundation.ts';
import type { SolvedOpening } from './openings.ts';
import { taperCut, taperView } from './section-taper.ts';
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

const rings = (b: FootingBody) => [...b.shape, ...(b.top ?? [])].flatMap((p) => [p.outer, ...p.holes]);

const CURVE = 24;

/**
 * Prostup v řezu: průnik jeho obrysu s rovinou. Kruh se řeže po oblouku – napříč pasem je vidět výška tětivy, podél
 * pasu celý kruh.
 */
function openingCut(o: SolvedOpening, f: SectionFrame): Vec2[][] {
  const [r, zc] = [o.opening.height / 2, (o.z0 + o.z1) / 2];
  return f.parts.flatMap((part) =>
    lineIntervals({ ...f, parts: [part] }, [o.plan]).map(([u0, u1]) => {
      if (o.opening.shape === 'rect') return rect(u0, o.z0, u1, o.z1);
      const us = Array.from(
        { length: CURVE + 1 },
        (_, i) => u0 + ((u1 - u0) * (1 - Math.cos((Math.PI * i) / CURVE))) / 2,
      );
      const arc = us.map((x) => {
        const off = lengthAt(o.path, atFrame(f, x, part.d0)) - o.station;
        return { x, half: Math.sqrt(Math.max(0, r * r - off * off)) };
      });
      const side = (k: 1 | -1) => arc.map(({ x, half }) => ({ x, y: zc + k * half }));
      return [...side(-1), ...side(1).reverse()];
    }),
  );
}

const standing = (u0: number, u1: number, z0: number, z1: number): CutPiece['band'] => ({
  path: { kind: 'line', start: { x: u1, y: z0 }, end: { x: u1, y: z1 } },
  sideA: 0,
  sideB: u1 - u0,
  extend: 0,
});

/** Řezané kusy základu: jeden na materiál části a úsek čáry řezu. */
export function footingCut(s: FootingSolved, f: SectionFrame, range: SectionRange | null): CutPiece[] {
  const holes = s.openings.flatMap((o) => openingCut(o, f));
  const cover = coverParts(s.type);
  return [...s.type.parts, ...cover].flatMap((part) => {
    const boxes = [...s.bodies, ...s.cover]
      .filter((b) => b.part === part)
      .flatMap((b): (readonly Vec2[])[] =>
        b.top ? taperCut(b, f) : lineIntervals(f, rings(b)).map(([u0, u1]) => rect(u0, b.z0, u1, b.z1)),
      );
    const solid = unionRings(boxes);
    return (holes.length ? difference(solid, holes) : solid).flatMap((shape): CutPiece[] => {
      const shapes = cropToRange([shape], range);
      if (!shapes.length) return [];
      const us = shape.outer.map((p) => p.x);
      const zs = shape.outer.map((p) => p.y);
      const [u0, u1] = [Math.min(...us), Math.max(...us)];
      const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
      return [
        {
          elementId: s.footing.id,
          materialId: part.materialId,
          core: !cover.includes(part),
          shapes,
          // Izolace na boku základu stojí jako vrstva stěny, ostatní části leží.
          band: cover.includes(part) ? standing(u0, u1, z0, z1) : horizontal(u0, u1, z0, z1 - z0),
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

/** Základ za rovinou řezu do hloubky pohledu: obrysy těles s nejbližší hloubkou. */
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
    const depth = Math.min(...ds);
    if (depth < 0 || depth > f.depth) return [];
    if (b.top) return taperView(b, f, part).map((box) => ({ box, depth }));
    const us = pts.map((p) => p.u);
    const u0 = Math.max(part.u0, Math.min(...us));
    const u1 = Math.min(part.u1, Math.max(...us));
    return u1 > u0 ? [{ box: rect(u0, b.z0, u1, b.z1), depth }] : [];
  });
  if (!seen.length) return [];
  const shapes: PlanePolygon[] = cropToRange(unionRings(seen.map((x) => x.box)), range);
  return shapes.length
    ? [{ elementId: s.footing.id, depth: Math.min(...seen.map((x) => x.depth)), shapes }]
    : [];
}
