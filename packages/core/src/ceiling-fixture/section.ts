// Zařízení v podhledu v řezu: proříznuté obrysem čarou řezu, za rovinou jako ostatní prvky se zakrýváním. Mezera v desce
// vzniká sama z otvoru (ceilingBoards).
import { planePolygon, rect } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { cropToRange } from '../section/cut.ts';
import { lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import { frontDepth, zoneRings } from '../section/front.ts';
import type { Projected } from '../section/projection.ts';
import type { Section } from '../section/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { MASK_COLOR } from '../symbol/types.ts';
import { fixtureParts, type FixturePart } from './bodies.ts';
import { FIXTURE_ROLE } from './draw-plan.ts';
import { shownFixtures, type ShownFixture } from './shown.ts';

interface Cut {
  readonly s: ShownFixture;
  readonly shapes: Projected['shapes'];
}

const cutPart = (p: FixturePart, f: SectionFrame) =>
  lineIntervals(f, [p.outline]).map(([u0, u1]) => ({ outer: rect(u0, p.z0, u1, p.z1), holes: [] }));

/** Část mimo rovinu v celé šířce: lanko proříznutého svítidla patří do řezu, i když je těsně před rovinou nebo za ní. */
function wholePart(p: FixturePart, f: SectionFrame) {
  const us = p.outline.map((q) => toFrame(f, q).u);
  return [{ outer: rect(Math.min(...us), p.z0, Math.max(...us), p.z1), holes: [] }];
}

function cutOf(s: ShownFixture, sec: Section, f: SectionFrame): Cut | null {
  const parts = fixtureParts(s.x, s.place).map((p) => ({ p, cut: cutPart(p, f) }));
  if (!parts.some((x) => x.cut.length)) return null;
  const shapes = parts.flatMap(({ p, cut }) =>
    cropToRange(cut.length || p.role === 'housing' ? cut : wholePart(p, f), sec.range),
  );
  return shapes.length ? { s, shapes } : null;
}

/** Zařízení, která rovina řezu protíná. */
export const cutFixtures = (m: Model, s: Section, f: SectionFrame): Cut[] =>
  s.kind === 'section' ? shownFixtures(m, s).flatMap((x) => cutOf(x, s, f) ?? []) : [];

export function drawCutFixtures(m: Model, s: Section, f: SectionFrame): Primitive[] {
  return cutFixtures(m, s, f).flatMap(({ s: { x, g }, shapes }): Primitive[] => {
    const stroke = g.item('ceiling.fixtureCut')?.stroke;
    const source = { elementId: x.el.id, role: FIXTURE_ROLE };
    if (!stroke) return [];
    return shapes.flatMap((p): Primitive[] => [
      { kind: 'fill', polygon: p.outer, color: MASK_COLOR, transparency: 0, source },
      { kind: 'line', points: p.outer, closed: true, stroke, source },
    ]);
  });
}

export interface FixtureView extends Projected {
  readonly g: ElementGraphics;
}

/** Zařízení za rovinou řezu do hloubky pohledu; proříznuté se podruhé nekreslí. */
export function projectedFixtures(m: Model, s: Section, f: SectionFrame): FixtureView[] {
  if (s.kind !== 'section') return [];
  return shownFixtures(m, s).flatMap((x): FixtureView[] => {
    if (!x.g.item('ceiling.fixtureCut') || cutOf(x, s, f)) return [];
    return fixtureParts(x.x, x.place)
      .filter((p) => p.role !== 'housing')
      .flatMap((p) =>
        zoneRings(f, planePolygon(p.outline)).flatMap((points): FixtureView[] => {
          const us = points.map((q) => q.u);
          const outer = rect(Math.min(...us), p.z0, Math.max(...us), p.z1);
          const shapes = cropToRange([{ outer, holes: [] }], s.range);
          const depth = Math.min(...points.map((q) => q.d));
          return shapes.length
            ? [{ elementId: x.x.el.id, depth, shapes, front: frontDepth([points]), g: x.g }]
            : [];
        }),
      );
  });
}
