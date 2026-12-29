// Odsadit (AutoCAD OFFSET, Archicad Odsadit; návrh Editor 2D -2, 4.2): rovnoběžná / soustředná kopie tvaru
// o vzdálenost na stranu bodu kliknutí, nebo bodem (vzdálenost = od tvaru k bodu). Křivka s oblouky se
// odsadí jako celek a rohy se prodlouží do ostrého rohu (AutoCAD výchozí, Rozhodl Code 5).
import {
  carrierOf,
  dist,
  dot,
  intersect,
  leftNormal,
  offsetPath,
  sub,
  withEnd,
  type Path,
  type Vec2,
} from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import { pathSegments } from '../path.ts';
import type { DraftShape } from '../types.ts';
import { directionAt, nearestSegment, pathOfSegments, segmentsOf } from './curve.ts';

/** Vzdálenost bodu od tvaru (odsazení bodem). */
export function distanceToShape(s: DraftShape, q: Vec2): number {
  if (s.kind === 'circle') return Math.abs(dist(q, s.center) - s.radius);
  const segs = segmentsOf(s);
  if (!segs) return fail('invalid', 'Odsadit jde čára, oblouk, kružnice nebo křivka');
  return dist(q, nearestSegment(segs, q).point);
}

/** Znaménko strany: +1 = vlevo od směru úseku (offsetPath), −1 = vpravo. */
function sideOf(segs: readonly Path[], q: Vec2): number {
  const h = nearestSegment(segs, q);
  const seg = segs[h.index] as Path;
  return dot(sub(q, h.point), leftNormal(directionAt(seg, h.point))) >= 0 ? 1 : -1;
}

/** Odsazený úsek; oblouk, který by se „obrátil“, se odmítne. */
function offsetSeg(p: Path, o: number): Path {
  const r = offsetPath(p, o);
  if (p.kind === 'arc' && Math.abs(p.bulge) > 1e-12) {
    const before = dist(p.start, p.end);
    const after = dist(r.start, r.end);
    const flipped = dot(sub(p.end, p.start), sub(r.end, r.start)) <= 0 && before > 1e-9;
    if (flipped || (after < 1e-9 && before > 1e-9))
      fail('invalid', 'Oblouk je menší než vzdálenost odsazení – odsaď na druhou stranu');
  }
  return r;
}

/** Spoj dvou odsazených úseků: průsečík nosných křivek nejblíž konci prvního (ostrý roh). */
function joinCorner(a: Path, b: Path): [Path, Path] {
  if (dist(a.end, b.start) < 1e-6) return [a, b];
  const xs = intersect(carrierOf(a), carrierOf(b));
  const x = xs.sort((p, q) => dist(p, a.end) - dist(q, a.end))[0];
  if (!x) return [a, b];
  return [withEnd(a, 'end', x), withEnd(b, 'start', x)];
}

function offsetSegments(segs: readonly Path[], o: number, closed: boolean): Path[] {
  const out = segs.map((p) => offsetSeg(p, o));
  const n = out.length;
  const joins = closed ? n : n - 1;
  for (let i = 0; i < joins; i++) {
    const j = (i + 1) % n;
    const [a, b] = joinCorner(out[i] as Path, out[j] as Path);
    out[i] = a;
    out[j] = b;
  }
  // Rovný úsek kratší, než dovolí odsazení dovnitř, by se otočil a obrys zkroutil.
  out.forEach((p, i) => {
    const q = segs[i] as Path;
    if (p.kind === 'line' && dot(sub(q.end, q.start), sub(p.end, p.start)) <= 0)
      fail('invalid', 'Úsek je kratší, než dovolí odsazení – zmenši vzdálenost nebo odsaď na druhou stranu');
  });
  // Mezera, kterou průsečík nespojí (rovnoběžné sousední úseky), se překlene úsečkou.
  const filled: Path[] = [];
  out.forEach((p, i) => {
    filled.push(p);
    const next = out[(i + 1) % n] as Path;
    if ((closed || i < n - 1) && dist(p.end, next.start) > 1e-6)
      filled.push({ kind: 'line', start: p.end, end: next.start });
  });
  return filled;
}

/**
 * Odsazený tvar. `side` = bod na straně, kam se odsazuje; `distance` > 0 (u odsazení bodem
 * `distanceToShape`). Čára, oblouk, kružnice, otevřená i uzavřená křivka.
 */
export function offsetShape(s: DraftShape, distance: number, side: Vec2): DraftShape {
  if (!(distance > 0)) fail('invalid', 'Vzdálenost odsazení musí být větší než 0');
  if (s.kind === 'circle' || s.kind === 'arc') {
    const r = s.radius + (dist(side, s.center) > s.radius ? distance : -distance);
    if (r <= 1e-6) fail('invalid', 'Poloměr je menší než vzdálenost odsazení – odsaď ven');
    return { ...s, radius: r };
  }
  if (s.kind === 'line') {
    const seg: Path = { kind: 'line', start: s.a, end: s.b };
    const o = offsetPath(seg, distance * sideOf([seg], side));
    return { kind: 'line', a: o.start, b: o.end };
  }
  if (s.kind !== 'polyline') return fail('invalid', 'Odsadit jde čára, oblouk, kružnice nebo křivka');
  // Bod zadaný dvakrát za sebou dá úsek bez směru, rovnoběžka k němu není.
  const segs = pathSegments(s.path).filter((p) => dist(p.start, p.end) > 1e-6);
  if (!segs.length) fail('invalid', 'Křivka má všechny body na jednom místě, odsadit ji nejde');
  const out = offsetSegments(segs, distance * sideOf(segs, side), s.path.closed);
  return { kind: 'polyline', path: pathOfSegments(out, s.path.closed) };
}

/** Odsazení bodem: tvar procházející bodem `through`. */
export const offsetThrough = (s: DraftShape, through: Vec2): DraftShape =>
  offsetShape(s, distanceToShape(s, through), through);
