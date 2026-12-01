// Pás vrstvy stěny mezi dvěma offsety (přímka, oblouk, lichoběžník), na koncích prodloužený za uzel.
// Vyčleněno z junction/wall.ts kvůli velikosti (základ 33).
import {
  add,
  angleOf,
  arcData,
  arcPoints,
  mul,
  norm,
  offsetPath,
  sub,
  tangentAt,
  tessellate,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import { slantedLine } from '../wall/taper.ts';
import { signedArea } from './half-plane.ts';

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/**
 * Pás obloukové stěny (Z5): soustředné oblouky po společné mřížce, na koncích prodloužené po kružnici
 * (nejvýš 60° a tak, aby polovina pásu nepřesáhla 175° od středu stěny).
 */
function arcBand(path: Extract<Path, { kind: 'arc' }>, lo: number, hi: number, ext: Record<PathEnd, number>) {
  const a = arcData(path);
  const s = Math.sign(a.sweep);
  const a0 = angleOf(sub(path.start, a.center));
  const cap = Math.max(0, Math.min(Math.PI / 3, (175 * Math.PI) / 180 - Math.abs(a.sweep) / 2));
  const side = (o: number) => {
    const r = a.radius - s * o;
    const e0 = Math.min(cap, ext.start / Math.max(r, 1));
    const e1 = Math.min(cap, ext.end / Math.max(r, 1));
    return arcPoints(a.center, r, a0 - s * e0, a.sweep + s * (e0 + e1));
  };
  const poly = [...side(lo), ...side(hi).reverse()];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}

/**
 * Pás mezi offsety `lo` a `hi`, na koncích prodloužený po tečně (proti směru hodin). Lichoběžníková stěna
 * (STAV-steny-tvar): `end` = offsety na konci, hranice jsou šikmé přímky prodloužené ve svém směru.
 */
export function bandPolygon(
  path: Path,
  lo: number,
  hi: number,
  ext: Record<PathEnd, number>,
  end?: { lo: number; hi: number },
): Vec2[] {
  if (isArc(path)) return arcBand(path, lo, hi, ext);
  if (end) return slantedBand(path, [lo, end.lo], [hi, end.hi], ext);
  const ts = tangentAt(path, 'start');
  const te = tangentAt(path, 'end');
  const side = (o: number) => {
    const pts = tessellate(offsetPath(path, o));
    const first = pts[0] as Vec2;
    const last = pts[pts.length - 1] as Vec2;
    return [
      ...(ext.start > 0 ? [sub(first, mul(ts, ext.start))] : []),
      ...pts,
      ...(ext.end > 0 ? [add(last, mul(te, ext.end))] : []),
    ];
  };
  const poly = [...side(lo), ...side(hi).reverse()];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}

function slantedBand(path: Path, lo: [number, number], hi: [number, number], ext: Record<PathEnd, number>) {
  const side = ([o0, o1]: [number, number]) => {
    const l = slantedLine(path, o0, o1);
    const d = norm(sub(l.end, l.start));
    return [sub(l.start, mul(d, ext.start)), add(l.end, mul(d, ext.end))];
  };
  const poly = [...side(lo), ...side(hi).reverse()];
  return signedArea(poly) >= 0 ? poly : poly.reverse();
}
