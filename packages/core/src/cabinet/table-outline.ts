// Tvar desky stolu (menu nábytku E6, STAV-nabytek-atyp „Lavice, pult a doplňky na bok“): zaoblené rohy, ovál
// a vlastní obrys jsou obrys dílce desky. Při změně šířky, hloubky nebo tloušťky tvar zůstane: zaoblení drží poloměr,
// ovál se spočítá znovu, vlastní obrys se protáhne jako Stretch a křivka bez rovné hrany se zvětší úměrně.
import { mul, sub, type Vec2 } from '../geometry/index.ts';
import { ringPolygon, selfCrossAt } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import { fitContour, storedOutline } from './board-outline.ts';
import type { TableParams } from './table.ts';
import type { Board } from './types.ts';

/** Tvary desky v příkazu: kruh je druh stolu, ostatní nese obrys desky. */
export const TOP_SHAPES = ['rect', 'round', 'rounded', 'oval', 'contour'] as const;
export type TopShape = (typeof TOP_SHAPES)[number];
export const DEFAULT_RADIUS = 80;

const EPS = 0.05;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const QUARTER = Math.tan(Math.PI / 8);

/** Obdélník se zaoblenými rohy (poloměr nejvýš půlka menší strany). */
export function roundedContour(l: number, w: number, radius: number): Contour {
  const r = Math.min(Math.max(0, radius), l / 2, w / 2);
  const raw: [number, number, number][] = [
    [r, 0, 0],
    [l - r, 0, QUARTER],
    [l, r, 0],
    [l, w - r, QUARTER],
    [l - r, w, 0],
    [r, w, QUARTER],
    [0, w - r, 0],
    [0, r, QUARTER],
  ];
  // Rovná hrana nulové délky (rohy se potkají) vypadne.
  const keep = raw.filter(([x, y, b], i) => {
    const n = raw[(i + 1) % raw.length] as [number, number, number];
    return b !== 0 || Math.hypot(n[0] - x, n[1] - y) > EPS;
  });
  return storedOutline({ points: keep.map(([x, y]) => ({ x, y })), bulges: keep.map((k) => k[2]) }).contour;
}

/** Ovál ze čtyř oblouků, které na sebe hladce navazují (truhlářská konstrukce oválu do obdélníku). */
export function ovalContour(l: number, w: number): Contour {
  const [a, b] = [Math.max(l, w) / 2, Math.min(l, w) / 2];
  const c = Math.hypot(a, b);
  const r = (c * (c - (a - b))) / (2 * a);
  const R = (c * (c + (a - b))) / (2 * b);
  // Čtverec = kruh: středy oblouků splynou, dělí se po osminách.
  const f = a - b < EPS ? Math.PI / 4 : Math.atan2(R - b, a - r);
  const t = { x: a - r + r * Math.cos(f), y: r * Math.sin(f) };
  // Oblouky dělené v osách, ať obal obrysu vyjde přesně na rozměr desky.
  const [end, long] = [Math.tan(f / 4), Math.tan((Math.PI / 2 - f) / 4)];
  const pts = [
    { x: a, y: 0 },
    t,
    { x: 0, y: b },
    { x: -t.x, y: t.y },
    { x: -a, y: 0 },
    { x: -t.x, y: -t.y },
    { x: 0, y: -b },
    { x: t.x, y: -t.y },
  ];
  const turn = (p: Vec2): Vec2 => (l >= w ? p : { x: -p.y, y: p.x });
  const points = pts.map(turn).map((p) => ({ x: p.x + l / 2, y: p.y + w / 2 }));
  return storedOutline({ points, bulges: [end, long, long, end, end, long, long, end] }).contour;
}

/** Stejný obrys bez ohledu na to, kterým bodem začíná. */
function sameRing(a: Contour, b: Contour): boolean {
  const n = a.points.length;
  if (n !== b.points.length || a.holes?.length || b.holes?.length) return false;
  return a.points.some((_, s) =>
    b.points.every((q, i) => {
      const k = (i + s) % n;
      const flat = Math.abs((a.bulges[k] ?? 0) - (b.bulges[i] ?? 0)) < 1e-3;
      return flat && distance(a.points[k] as Vec2, q) < EPS;
    }),
  );
}

/** Tvar desky, jak ho zná uživatel; `radius` jen u zaoblené. */
export function topShapeOf(
  table: Pick<TableParams, 'shape'>,
  b: Pick<Board, 'outline' | 'length' | 'width'>,
): { shape: TopShape; radius?: number } {
  if (table.shape === 'round') return { shape: 'round' };
  if (!b.outline) return { shape: 'rect' };
  const o = fitContour(b.outline, b.length, b.width);
  if (sameRing(o, ovalContour(b.length, b.width))) return { shape: 'oval' };
  const onFront = o.points.filter((p) => Math.abs(p.y) < EPS).map((p) => p.x);
  const radius = Math.round(Math.min(...onFront) * 10) / 10;
  return radius > 0 && sameRing(o, roundedContour(b.length, b.width, radius))
    ? { shape: 'rounded', radius }
    : { shape: 'contour' };
}

/** Bod uprostřed oblouku úseku a → b s vyboulením `k`. */
const arcMid = (a: Vec2, b: Vec2, k: number): Vec2 => {
  const d = sub(b, a);
  return { x: (a.x + b.x) / 2 + (d.y * k) / 2, y: (a.y + b.y) / 2 - (d.x * k) / 2 };
};

/** Vyboulení oblouku a → m → b (úhel nad tětivou z bodu na oblouku). */
function bulgeThrough(a: Vec2, m: Vec2, b: Vec2, sign: number): number {
  const [u, v] = [sub(a, m), sub(b, m)];
  const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
  return sign * Math.tan((Math.PI - Math.acos(Math.max(-1, Math.min(1, cos)))) / 2);
}

/** Obrys zvětšený úměrně na l × w; oblouky projdou zvětšeným středem. */
export function scaleContour(c: Contour, from: { l: number; w: number }, l: number, w: number): Contour {
  const at = (p: Vec2): Vec2 => ({ x: (p.x * l) / from.l, y: (p.y * w) / from.w });
  const ring = (r: Contour): Contour => ({
    points: r.points.map(at),
    bulges: r.bulges.map((k, i) => {
      if (!k) return 0;
      const [a, b] = [r.points[i] as Vec2, r.points[(i + 1) % r.points.length] as Vec2];
      return bulgeThrough(at(a), at(arcMid(a, b, k)), at(b), Math.sign(k));
    }),
  });
  const out = { ...ring(c), ...(c.holes?.length && { holes: c.holes.map(ring) }) };
  // Oblouky mimo osy obal nepatrně změní – srovná se na zadaný rozměr.
  return fitContour(storedOutline(out).contour, l, w);
}

/** Obrys desky na novém rozměru – tvar zůstane. */
export function refitOutline(
  b: Pick<Board, 'outline' | 'length' | 'width'>,
  l: number,
  w: number,
): Contour | undefined {
  if (!b.outline) return undefined;
  if (b.length === l && b.width === w) return b.outline;
  const o = fitContour(b.outline, b.length, b.width);
  const own = topShapeOf({ shape: 'rect' }, b);
  if (own.shape === 'oval') return ovalContour(l, w);
  if (own.shape === 'rounded') return roundedContour(l, w, own.radius ?? 0);
  const size = { l: b.length, w: b.width };
  if (o.bulges.every((k) => k !== 0)) return scaleContour(o, size, l, w);
  const out = fitContour(o, l, w);
  return selfCrossAt(ringPolygon(out)) ? scaleContour(o, size, l, w) : out;
}

const inside = (ring: readonly Vec2[], p: Vec2): boolean => {
  let odd = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  });
  return odd;
};

function toEdge(a: Vec2, b: Vec2, p: Vec2): number {
  const d = sub(b, a);
  const n = d.x * d.x + d.y * d.y;
  const t = n ? Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / n)) : 0;
  return distance(p, { x: a.x + mul(d, t).x, y: a.y + mul(d, t).y });
}

/** Nejmenší mezera nohy od okraje tvarované desky (mm), když je zadané odsazení větší. */
const LEG_MARGIN = 20;

/**
 * Jak blízko středu musí obdélník podnože (půlky hx × hy) být, aby nečněl z desky ve tvaru; 1 = beze změny. Deska
 * s výřezem, kde se podnož nevejde nikam, zůstane u rohů obalu jako u obdélníku.
 */
export function insideFactor(o: Contour | undefined, l: number, w: number, h: Vec2, inset: number): number {
  if (!o) return 1;
  const ring = ringPolygon(fitContour(o, l, w));
  const margin = Math.min(inset, LEG_MARGIN) - EPS;
  const free = (p: Vec2) =>
    inside(ring, p) && ring.every((a, i) => toEdge(a, ring[(i + 1) % ring.length] as Vec2, p) >= margin);
  for (let s = 1; s > 0.3; s -= 0.02) {
    const [x, y] = [h.x * s, h.y * s];
    const corners = [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: l / 2 + i * x, y: w / 2 + j * y })));
    if (corners.every(free)) return s;
  }
  return 1;
}
