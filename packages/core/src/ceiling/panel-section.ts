// Kazety, lamely a textilie v řezu podhledu (návrh podhledů P9): kde řez křižuje spáry rastru, tam je T profil, a nad
// děrovanou deskou i lamelami leží akustická textilie.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { gridJoints, type PanelGrid } from './panel-grid.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import { mergedRegions } from './solve.ts';
import type { CeilingType } from './types.ts';

/** Má skladba nad deskou textilii? */
export const hasFelt = (t: CeilingType): boolean =>
  t.panel?.kind === 'slat' || t.panel?.kind === 'perforated';

/** Místa na čáře řezu, kde křižuje spáry kazet (mm po výkrese, vzestupně). */
export function jointStations(g: PanelGrid, f: SectionFrame): number[] {
  const at = gridJoints(g).flatMap(([a, b]) => {
    const [p, q] = [toFrame(f, a), toFrame(f, b)];
    return f.parts.flatMap(({ u0, u1, d0 }) => {
      if (p.d < d0 === q.d < d0) return [];
      const u = p.u + ((d0 - p.d) / (q.d - p.d)) * (q.u - p.u);
      return u > u0 && u < u1 ? [u] : [];
    });
  });
  return at.sort((x, y) => x - y);
}

/** Textilie jako čára na horním líci desky. */
export function drawFelt(s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  const stroke = x.g.item('ceiling.felt')?.stroke;
  if (!stroke) return [];
  const source = { elementId: x.s.ceiling.id, role: 'akustická textilie podhledu' };
  const seen = (z: number) => !s.range || (z > s.range.bottom && z < s.range.top);
  return mergedRegions(x.s.regions)
    .filter((r) => hasFelt(r.type) && seen(r.top))
    .flatMap((r) =>
      lineIntervals(f, ringsOf(r.polygons)).map(([u0, u1]): Primitive => {
        const points: Vec2[] = [
          { x: u0, y: r.top },
          { x: u1, y: r.top },
        ];
        return { kind: 'line', points, closed: false, stroke, source };
      }),
    );
}
