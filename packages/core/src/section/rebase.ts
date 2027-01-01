// Anotace řezu po změně jeho čáry (revize 33-1): poloha po výkrese se měří od levého okraje řezu, takže posun nebo
// prodloužení čáry podél ní by volnou kresbu, značky a kóty posunul proti konstrukci. Posunou se zpět o stejný kus.
// Obrácený řez je zrcadlový výkres: délkové kóty jdou s ním, aby měřily tatáž místa (jinak by se jim zaměnily boky).
import { translateShape } from '../drafting/transform.ts';
import { dist, dot, mul, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { sectionFrame } from './frame.ts';
import type { Section } from './types.ts';

/** O kolik se po výkrese posunul obraz modelu (mm); otočený nebo obrácený řez = 0 (jiný výkres). */
export function sectionShift(was: Section, now: Section): number {
  const [a, b] = [sectionFrame(was), sectionFrame(now)];
  if (dist(a.right, b.right) > 1e-6 || dist(a.look, b.look) > 1e-6) return 0;
  const du = dot(sub(a.origin, b.origin), b.right);
  return Math.abs(du) < 1e-6 ? 0 : du;
}

/** Poloha značky je posun od otvoru nebo rohu stěny, ne od okraje výkresu. */
const relative = (r: LevelRef) => r.kind === 'opening' || r.kind === 'terrainMark';

/** Místo na šikmé čáře (kóta na vrstvu střechy) se měří od okraje výkresu, jde tedy s kótou. */
const shifted = (r: SectionDimRef, du: number): SectionDimRef =>
  r.kind === 'layer' && r.spot ? { ...r, spot: { ...r.spot, x: r.spot.x + du } } : r;

const mapOwn = <T>(rec: Readonly<Record<Id, T>>, own: (x: T) => boolean, f: (x: T) => T) =>
  Object.values(rec).some(own)
    ? Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, own(x) ? f(x) : x]))
    : rec;

/** Odkaz na zrcadlovém výkresu: levý bok je pravý, místo na čáře se překlopí (`at` = nová poloha po výkrese). */
function mirroredRef(r: SectionDimRef, at: (u: number) => number): SectionDimRef {
  if (r.kind === 'layer' && r.spot) return { ...r, spot: { ...r.spot, x: at(r.spot.x) } };
  if (r.kind !== 'side' || (r.side !== 'left' && r.side !== 'right')) return r;
  return { ...r, side: r.side === 'left' ? 'right' : 'left' };
}

/** Délkové kóty řezu, který se na téže čáře obrátil (pohled z druhé strany); jinak model beze změny. */
function mirroredDims(m: Model, was: Section, now: Section): Model {
  const [a, b] = [sectionFrame(was), sectionFrame(now)];
  const v = sub(a.origin, b.origin);
  if (dist(a.right, mul(b.right, -1)) > 1e-6 || Math.abs(dot(v, b.look)) > 1e-6) return m;
  const at = (u: number) => dot(v, b.right) - u;
  const sectionDims = mapOwn(
    m.sectionDims,
    (d) => d.sectionId === now.id,
    (d) => ({
      ...{ ...d, a: mirroredRef(d.a, at), b: mirroredRef(d.b, at) },
      offset: d.orientation === 'horizontal' ? d.offset : at(d.offset),
      ...(d.textShift && d.orientation !== 'vertical' && { textShift: -d.textShift }),
    }),
  );
  return sectionDims === m.sectionDims ? m : { ...m, sectionDims };
}

/** Model se změněným řezem `now`, jehož kresba, značky a kóty zůstaly na svém místě u konstrukce. */
export function rebaseAnnotations(m: Model, was: Section, now: Section): Model {
  const du = sectionShift(was, now);
  if (!du) return mirroredDims(m, was, now);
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
      (d) => d.sectionId === now.id && !relative(d.ref),
      (d) => ({ ...d, at: d.at + du }),
    ),
    sectionDims: mapOwn(
      m.sectionDims,
      (d) =>
        d.sectionId === now.id &&
        (d.orientation !== 'horizontal' || d.a.kind === 'layer' || d.b.kind === 'layer'),
      (d) => ({
        ...{ ...d, a: shifted(d.a, du), b: shifted(d.b, du) },
        offset: d.orientation === 'horizontal' ? d.offset : d.offset + du,
      }),
    ),
  };
}
