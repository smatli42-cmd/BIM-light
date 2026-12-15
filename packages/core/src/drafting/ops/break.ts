// Rozdělit (AutoCAD BREAK / BREAKATPOINT, Archicad Rozdělit; návrh Editor 2D -2, 4.2): jedním bodem se čára,
// oblouk a otevřená křivka rozdělí na dvě položky, uzavřená křivka se v bodě otevře; dvěma body se vyřízne
// kus mezi nimi, z kružnice zbude oblouk (kus od prvního ke druhému bodu proti směru hodin – Rozhodl Code 6).
import { pointAt, type Path, type Vec2 } from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import type { DraftShape } from '../types.ts';
import { nearestSegment, pathOfSegments, segmentsOf, shapeOfSegment, subSegment, tiny } from './curve.ts';

/** Globální parametr bodu na úsecích: index úseku + t (0..1). */
const paramAt = (segs: readonly Path[], q: Vec2) => {
  const h = nearestSegment(segs, q);
  return h.index + h.t;
};

/** Úseky mezi globálními parametry g0 < g1 (u uzavřené smí g1 přetéct přes konec). */
function slice(segs: readonly Path[], g0: number, g1: number): Path[] {
  const out: Path[] = [];
  const n = segs.length;
  for (let k = Math.floor(g0); k < Math.ceil(g1); k++) {
    const seg = segs[((k % n) + n) % n] as Path;
    const t0 = Math.max(0, g0 - k);
    const t1 = Math.min(1, g1 - k);
    if (t1 - t0 > 1e-9) out.push(subSegment(seg, t0, t1, pointAt));
  }
  return out.filter((p) => !tiny(p));
}

/** Tvar z úseků: jeden úsek čáry / oblouku zůstane čárou / obloukem, jinak křivka. */
function asShape(segs: Path[], wasPolyline: boolean): DraftShape | null {
  if (!segs.length) return null;
  if (!wasPolyline && segs.length === 1) return shapeOfSegment(segs[0] as Path);
  return { kind: 'polyline', path: pathOfSegments(segs, false) };
}

function breakCircle(s: Extract<DraftShape, { kind: 'circle' }>, at: Vec2, at2?: Vec2): DraftShape[] {
  if (!at2) return fail('invalid', 'Kružnici rozděl dvěma body (vyřízne se kus mezi nimi)');
  const ang = (q: Vec2) => Math.atan2(q.y - s.center.y, q.x - s.center.x);
  if (Math.abs(ang(at) - ang(at2)) < 1e-9) fail('invalid', 'Body na kružnici musí být různé');
  return [{ kind: 'arc', center: s.center, radius: s.radius, start: ang(at2), end: ang(at) }];
}

/** Položky po rozdělení (první nahradí původní, další jsou nové). */
export function breakShape(s: DraftShape, at: Vec2, at2?: Vec2): DraftShape[] {
  if (s.kind === 'circle') return breakCircle(s, at, at2);
  const segs = segmentsOf(s);
  if (!segs) return fail('invalid', 'Rozdělit jde čára, oblouk, kružnice nebo křivka');
  const poly = s.kind === 'polyline';
  const closed = poly && s.path.closed;
  const n = segs.length;
  let g0 = paramAt(segs, at);
  let g1 = at2 ? paramAt(segs, at2) : g0;
  if (closed) {
    // Uzavřená: zbude kus od druhého bodu dál po směru až k prvnímu (jedním bodem celá křivka otevřená).
    if (g1 < g0 + 1e-9) g1 += n;
    const rest = at2 ? slice(segs, g1, g0 + n) : slice(segs, g0, g0 + n);
    if (!rest.length) fail('invalid', 'Body jsou stejné – není co vyříznout');
    return [{ kind: 'polyline', path: pathOfSegments(rest, false) }];
  }
  if (g1 < g0) [g0, g1] = [g1, g0];
  const pieces = [slice(segs, 0, g0), slice(segs, g1, n)]
    .map((p) => asShape(p, poly))
    .filter((p): p is DraftShape => !!p);
  if (!at2 && pieces.length < 2) fail('invalid', 'Bod je na konci – vyber bod uvnitř čáry');
  if (!pieces.length) fail('invalid', 'Vyříznutím by zmizela celá položka – použij Smazat');
  return pieces;
}
