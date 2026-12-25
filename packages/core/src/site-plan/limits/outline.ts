// Obrys místa do dotazu: krátký, protože ČGS odmítá adresy nad asi 2 000 znaků, a o půl metru menší, aby se jako zásah
// nepočítal soused, který má s pozemkem jen společnou hranici.
import { convexHull } from '../../outline2d/union.ts';
import type { JtskPoint } from '../../terrain/types.ts';

type Ring = readonly JtskPoint[];
const MAX_POINTS = 40;
const INSIDE = 0.5;

const area = (r: Ring) =>
  r.reduce((s, [x, y], i) => {
    const [a, b] = r[(i + 1) % r.length] as JtskPoint;
    return s + (x * b - a * y);
  }, 0) / 2;

/** Bez opakovaných bodů a po směru hodinových ručiček (vnější obrys podle ArcGIS). */
function clean(r: Ring): JtskPoint[] {
  const [x0, y0] = r[0] as JtskPoint;
  const pts = r.filter((p, i) => {
    const q = r[(i + r.length - 1) % r.length] as JtskPoint;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05;
  });
  return area(pts.map(([x, y]) => [x - x0, y - y0])) > 0 ? pts.reverse() : pts;
}

const away = (p: JtskPoint, a: JtskPoint, b: JtskPoint) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  return l ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l : Math.hypot(p[0] - a[0], p[1] - a[1]);
};

/** Vynechá body, které od spojnice sousedů neuhýbají o víc než `limit` m (Douglas–Peucker). */
function thin(line: Ring, limit: number): JtskPoint[] {
  const [a, b] = [line[0] as JtskPoint, line.at(-1) as JtskPoint];
  let far = 0;
  let at = 0;
  line.forEach((p, i) => {
    const d = i && i < line.length - 1 ? away(p, a, b) : 0;
    if (d > far) [far, at] = [d, i];
  });
  if (far <= limit) return [a, b];
  return [...thin(line.slice(0, at + 1), limit).slice(0, -1), ...thin(line.slice(at), limit)];
}

const thinRing = (r: Ring, limit: number): JtskPoint[] => {
  const half = Math.floor(r.length / 2);
  const start = r[0] as JtskPoint;
  return [
    ...thin(r.slice(0, half + 1), limit).slice(0, -1),
    ...thin([...r.slice(half), start], limit).slice(0, -1),
  ];
};

/** Obrys posunutý dovnitř; úzký pruh, kterému by posun převrátil strany, zůstane. */
function inner(r: Ring): Ring {
  const n = r.length;
  const side = (i: number) => {
    const [a, b] = [r[(i + n) % n] as JtskPoint, r[(i + 1) % n] as JtskPoint];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as const;
  };
  const out = r.map(([x, y], i): JtskPoint => {
    const [[ax, ay], [bx, by]] = [side(i - 1), side(i)];
    const k = INSIDE / Math.max(0.3, 1 + ax * bx + ay * by);
    return [x + (ax + bx) * k, y + (ay + by) * k];
  });
  const [x0, y0] = r[0] as JtskPoint;
  const size = (q: Ring) => area(q.map(([x, y]) => [x - x0, y - y0]));
  return size(out) < size(r) * 0.3 ? out : r;
}

const closed = (r: Ring): Ring => {
  const pts = r.map(([x, y]): JtskPoint => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  return [...pts, pts[0] as JtskPoint];
};

/** Obrysy do dotazu, dohromady nejvýš 40 bodů; mnoho pozemků se zeptá jedním obalem. */
export function askedRings(rings: readonly Ring[]): readonly Ring[] {
  const own = rings.map(clean).filter((r) => r.length >= 3);
  const count = (list: readonly Ring[]) => list.reduce((s, r) => s + r.length, 0);
  for (const limit of [0.05, 0.2, 0.5, 1, 2]) {
    const list = own.map((r) => thinRing(r, limit)).filter((r) => r.length >= 3);
    if (list.length === own.length && count(list) <= MAX_POINTS) return list.map((r) => closed(inner(r)));
  }
  const hull = convexHull(own.flat().map(([x, y]) => ({ x, y }))).map((p): JtskPoint => [p.x, p.y]);
  const around = clean(hull);
  for (let limit = 0.5; ; limit *= 2) {
    const r = thinRing(around, limit);
    if (r.length <= MAX_POINTS) return [closed(r)];
  }
}
