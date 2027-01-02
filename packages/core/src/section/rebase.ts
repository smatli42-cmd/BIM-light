// Anotace řezu po změně jeho čáry (revize 33-1): poloha po výkrese se měří od levého okraje řezu, takže posun nebo
// prodloužení čáry podél ní by volnou kresbu, značky a kóty posunul proti konstrukci. Posunou se zpět o stejný kus.
// Obrácený řez se překlopí celý (mirror.ts).
import { translateShape } from '../drafting/transform.ts';
import { dist, dot, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isAlong } from '../section-dim/along.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { sectionFrame } from './frame.ts';
import { mirrorAnnotations } from './mirror.ts';
import { mapOwn, relativeLevel } from './own.ts';
import type { Section } from './types.ts';

/** O kolik se po výkrese posunul obraz modelu (mm); otočený nebo obrácený řez = 0. */
export function sectionShift(was: Section, now: Section): number {
  const [a, b] = [sectionFrame(was), sectionFrame(now)];
  if (dist(a.right, b.right) > 1e-6 || dist(a.look, b.look) > 1e-6) return 0;
  const du = dot(sub(a.origin, b.origin), b.right);
  return Math.abs(du) < 1e-6 ? 0 : du;
}

/** Místo na šikmé čáře (kóta na vrstvu střechy) se měří od okraje výkresu, jde tedy s kótou. */
const shifted = (r: SectionDimRef, du: number): SectionDimRef =>
  r.kind === 'layer' && r.spot ? { ...r, spot: { ...r.spot, x: r.spot.x + du } } : r;

/** Model se změněným řezem `now`, jehož kresba, značky a kóty zůstaly na svém místě u konstrukce. */
export function rebaseAnnotations(m: Model, was: Section, now: Section): Model {
  const du = sectionShift(was, now);
  if (!du) return mirrorAnnotations(m, was, now);
  const mine = (o: { readonly kind: string; readonly sectionId?: Id }) =>
    o.kind === 'section' && o.sectionId === now.id;
  return {
    ...m,
    drafts: mapOwn(
      m.drafts,
      (d) => mine(d.owner),
      (d) => ({ ...d, shape: translateShape(d.shape, { x: du, y: 0 }) }),
    ),
    symbols: mapOwn(
      m.symbols,
      (s) => mine(s.owner),
      (s) => ({ ...s, at: { ...s.at, x: s.at.x + du } }),
    ),
    levelDims: mapOwn(
      m.levelDims,
      (d) => d.sectionId === now.id && !relativeLevel(d.ref),
      (d) => ({ ...d, at: d.at + du }),
    ),
    sectionDims: mapOwn(
      m.sectionDims,
      (d) =>
        d.sectionId === now.id &&
        !isAlong(d) &&
        (d.orientation !== 'horizontal' || d.a.kind === 'layer' || d.b.kind === 'layer'),
      (d) => ({
        ...{ ...d, a: shifted(d.a, du), b: shifted(d.b, du) },
        offset: d.orientation === 'horizontal' ? d.offset : d.offset + du,
      }),
    ),
  };
}
