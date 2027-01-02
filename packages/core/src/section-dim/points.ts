// Souřadnice a body kóty v řezu (kótovací čára) pro všechny tři směry: svisle, vodorovně a kolmo k šikmé čáře.
// Úrovně a boky prvků dává value.ts, hranice vrstev a líce střechy layer-lines.ts.
import { add, cross, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { layerZ } from '../level-dim/layers.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { layerLines, lineRun, type SectionLayerLine } from './layer-lines.ts';
import { alongPoints, isAlong } from './along.ts';
import { isPointRef, pointOf } from './line-ends.ts';
import { lineZ } from './line.ts';
import type { SectionDimension, SectionDimOrientation, SectionDimRef, SectionLayerRef } from './types.ts';
import { otherRefCoord } from './value.ts';

export { lineZ };

const tenth = (v: number) => Math.round(v * 10) / 10;
const outside = (v: number, a: number, b: number) => Math.max(a - v, v - b, 0);

/** Jak daleko je místo odkazu od čáry: nejdřív mimo její délku, pak napříč. */
function gap(l: SectionLayerLine, at: Vec2): number {
  if (lineRun(l) === 'vertical') return outside(at.y, l.a.y, l.b.y) * 1e3 + Math.abs(at.x - l.a.x);
  return outside(at.x, l.a.x, l.b.x) * 1e3 + Math.abs(at.y - lineZ(l, at.x));
}

/** Čára, na kterou odkaz míří; víc čar téže hranice (dvě roviny střechy) rozliší místo `spot`. */
export function refLine(m: Model, s: Section, r: SectionLayerRef): SectionLayerLine | null {
  const own = layerLines(m, s).filter(
    (l) =>
      l.elementId === r.elementId &&
      l.boundary === r.boundary &&
      (r.band === undefined || l.band === undefined || l.band === r.band),
  );
  const { spot } = r;
  if (!spot) return own[0] ?? null;
  return own.reduce<SectionLayerLine | null>((x, l) => (x && gap(x, spot) <= gap(l, spot) ? x : l), null);
}

/**
 * Výška hranice desky bez čáry v řezu: horní a spodní líc (ty se nabízejí jako hrany desky) a deska v pohledu. Takový
 * odkaz uměl uložit už formát 210. Střecha výšku bez místa nemá.
 */
export const layerLevel = (m: Model, r: SectionLayerRef): number | null => layerZ(m, r.elementId, r.boundary);

/** Souřadnice hranice vrstev ve směru kóty; null = čára v řezu není, nebo v tomto směru nejde měřit. */
function layerCoord(m: Model, s: Section, r: SectionLayerRef, o: SectionDimOrientation): number | null {
  const l = refLine(m, s, r);
  if (!l) return o === 'vertical' ? layerLevel(m, r) : null;
  if (o === 'aligned') return null;
  const run = lineRun(l);
  if (run === 'vertical') return o === 'horizontal' ? tenth(l.a.x) : null;
  if (o === 'vertical') {
    // Deska bez místa: její úroveň; u povrchu ve spádu nejnižší místo jako hrana desky.
    if (!r.spot && l.rise === undefined) return layerLevel(m, r);
    const u = r.spot?.x ?? (run === 'horizontal' ? l.a.x : null);
    return u === null || outside(u, l.a.x, l.b.x) > 1 ? null : tenth(lineZ(l, u));
  }
  if (run === 'horizontal' || !r.spot) return null;
  const u = l.a.x + ((r.spot.y - l.a.y) * (l.b.x - l.a.x)) / (l.b.y - l.a.y);
  return outside(u, l.a.x, l.b.x) > 1 ? null : tenth(u);
}

/** Souřadnice odkazu: z (svislá kóta) nebo u (vodorovná); null = odkaz neplatí nebo v tomto směru měřit nejde. */
export function sectionRefCoord(
  m: Model,
  s: Section,
  r: SectionDimRef,
  o: SectionDimOrientation = r.kind === 'side' ? 'horizontal' : 'vertical',
): number | null {
  if (r.kind === 'layer') return layerCoord(m, s, r, o);
  if (isPointRef(r)) {
    const at = pointOf(m, s, r)?.at;
    return at && o !== 'aligned' ? tenth(o === 'vertical' ? at.y : at.x) : null;
  }
  return o === (r.kind === 'side' ? 'horizontal' : 'vertical') ? otherRefCoord(m, s, r) : null;
}

/** Směr šikmé čáry zleva doprava. */
export const lineDir = (l: SectionLayerLine): Vec2 => norm(sub(l.b, l.a));

/** Rovnoběžné čáry (mezi nimi jde měřit kolmo). */
export const parallel = (a: SectionLayerLine, b: SectionLayerLine): boolean =>
  Math.abs(cross(lineDir(a), lineDir(b))) < 1e-3;

/** Bod čáry `l`, kterým prochází kolmá kótovací čára s patou v `offset`. */
function footPoint(l: SectionLayerLine, offset: number): Vec2 {
  const t = lineDir(l);
  const base = { x: offset, y: lineZ(l, offset) - (l.rise ?? 0) };
  return add(l.a, mul(t, dot(sub(base, l.a), t)));
}

/** Pata kolmé kótovací čáry, která prochází bodem `p` (opak footPoint). */
export function footOffset(l: SectionLayerLine, p: Vec2): number {
  const t = lineDir(l);
  const on = { x: p.x, y: lineZ(l, p.x) - (l.rise ?? 0) };
  return p.x + dot(sub(p, on), t) * t.x;
}

type Placed = Pick<SectionDimension, 'orientation' | 'a' | 'b' | 'offset'>;

/** Čára prvního odkazu kolmé kóty. */
export const alignedLine = (m: Model, s: Section, d: Pick<Placed, 'a'>): SectionLayerLine | null =>
  d.a.kind === 'layer' ? refLine(m, s, d.a) : null;

function alignedPoints(m: Model, s: Section, d: Placed): [Vec2, Vec2] | null {
  const [a, b] = [alignedLine(m, s, d), d.b.kind === 'layer' ? refLine(m, s, d.b) : null];
  if (!a || !b || lineRun(a) === 'vertical' || lineRun(b) === 'vertical' || !parallel(a, b)) return null;
  const p = footPoint(a, d.offset);
  const t = lineDir(a);
  const n = { x: -t.y, y: t.x };
  return [p, add(p, mul(n, dot(sub(b.a, p), n)))];
}

/** Body kóty na výkrese řezu (začátek a konec kótovací čáry); null = odkaz neplatí. */
export function sectionDimPoints(model: Model, s: Section, d: Placed): [Vec2, Vec2] | null {
  if (isAlong(d)) return alongPoints(model, s, d);
  if (d.orientation === 'aligned') return alignedPoints(model, s, d);
  const [a, b] = [d.a, d.b].map((r) => sectionRefCoord(model, s, r, d.orientation));
  if (a === null || b === null || a === undefined || b === undefined) return null;
  const at = (v: number): Vec2 =>
    d.orientation === 'vertical' ? { x: d.offset, y: v } : { x: v, y: d.offset };
  return [at(a), at(b)];
}

/** Hodnota kóty v řezu (vzdálenost obou odkazů), null = odkaz neplatí. */
export function sectionDimValue(m: Model, s: Section, d: Placed): number | null {
  const p = sectionDimPoints(m, s, d);
  return p && Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
}
