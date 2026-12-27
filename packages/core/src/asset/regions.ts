// Plochy z obrysů (atyp A6): výplň podle pravidla nonzero / evenodd, tah jako pás a rozdělení překrytých barev, aby
// každé místo mělo jednu barvu (ve 3D neblikají a na výkrese se neukáže, co je zakryté).
import type { MultiPolygon } from 'polygon-clipping';
import { polygonClip } from '../covering/robust-clip.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Budget } from './limits.ts';
import type { ArtShape } from './types.ts';

export type Region = MultiPolygon;
type Ring = readonly Vec2[];

const area2 = (r: Ring) =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);

function winding(p: Vec2, r: Ring): number {
  let w = 0;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = [r[i] as Vec2, r[(i + 1) % r.length] as Vec2];
    const side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
    if (a.y <= p.y && b.y > p.y && side > 0) w++;
    else if (a.y > p.y && b.y <= p.y && side < 0) w--;
  }
  return w;
}

/** Bod těsně uvnitř obrysu u středu jeho nejdelší hrany. */
function justInside(r: Ring): Vec2 {
  let [best, len] = [0, 0];
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length] as Vec2;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > len) [best, len] = [i, d];
  });
  const [a, b] = [r[best] as Vec2, r[(best + 1) % r.length] as Vec2];
  const e = (Math.min(1e-3 * len, 1e-2) * Math.sign(area2(r))) / (len || 1);
  return { x: (a.x + b.x) / 2 - (b.y - a.y) * e, y: (a.y + b.y) / 2 + (b.x - a.x) * e };
}

const multi = (r: Ring): Region => [[[...r, r[0] as Vec2].map((p): [number, number] => [p.x, p.y])]];

const ringsOf = (m: Region): Ring[] =>
  m.flatMap((p) => p.map((r) => r.slice(0, -1).map(([x, y]) => ({ x, y }))));
const sizeOf = (m: Region) => m.reduce((n, p) => n + p.reduce((k, r) => k + r.length, 0), 0);

/** Plocha obrysů: díry jsou obrysy, uvnitř kterých výplň podle pravidla není. */
export function fillRegion(rings: readonly Ring[], evenOdd: boolean, limit?: Budget): Region {
  const ok = rings.filter((r) => r.length >= 3 && Math.abs(area2(r)) > 1e-6);
  limit?.cross(ok);
  // Pravidlo nonzero porovná každý obrys se všemi; jeden bod je proti skládání ploch levný.
  if (!evenOdd) limit?.work((ok.length * ok.reduce((n, r) => n + r.length, 0)) / 200);
  const filled = (w: number) => (evenOdd ? w % 2 !== 0 : w !== 0);
  const edges = ok.filter((r) => {
    if (evenOdd || ok.length === 1) return true;
    const p = justInside(r);
    const inside = ok.reduce((s, x) => s + winding(p, x), 0);
    return filled(inside) !== filled(inside - Math.sign(area2(r)));
  });
  const [first, ...rest] = edges.map(multi);
  return first ? polygonClip.xor(first, ...rest) : [];
}

const disc = (c: Vec2, r: number): Ring =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  });

/** Tah jako pás šířky `width` s oblými spoji; konce otevřené čáry jsou rovné. */
export function strokeRegion(pts: Ring, closed: boolean, width: number, limit?: Budget): Region {
  const h = width / 2;
  const n = closed ? pts.length : pts.length - 1;
  const parts: Region[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [pts[i] as Vec2, pts[(i + 1) % pts.length] as Vec2];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-9) continue;
    const [nx, ny] = [(-(b.y - a.y) / l) * h, ((b.x - a.x) / l) * h];
    const quad = [
      { x: a.x + nx, y: a.y + ny },
      { x: a.x - nx, y: a.y - ny },
      { x: b.x - nx, y: b.y - ny },
      { x: b.x + nx, y: b.y + ny },
    ];
    parts.push(multi(quad));
    if (closed || i > 0) parts.push(multi(disc(a, h)));
  }
  limit?.cross(parts.flatMap((p) => ringsOf(p)));
  const [first, ...rest] = parts;
  return first ? polygonClip.union(first, ...rest) : [];
}

const box = (m: Region) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of m)
    for (const [x, y] of p[0] ?? [])
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return { x0, y0, x1, y1 };
};
export const regionBox = box;

/** Od každé plochy odečte, co leží nad ní (pozdější je výš). */
export function withoutOverlaps(list: readonly { color: string; region: Region }[], limit?: Budget) {
  const crossings = limit?.cross(list.flatMap((x) => ringsOf(x.region))) ?? 0;
  const boxes = list.map((x) => box(x.region));
  return list.map((x, i) => {
    const a = boxes[i] as ReturnType<typeof box>;
    const over = list.slice(i + 1).filter((_, j) => {
      const b = boxes[i + 1 + j] as ReturnType<typeof box>;
      return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    });
    if (over.length) limit?.work(crossings + over.reduce((n, o) => n + sizeOf(o.region), 0));
    return over.length ? { ...x, region: polygonClip.difference(x.region, ...over.map((o) => o.region)) } : x;
  });
}

const r2 = (v: number) => Math.round(v * 100) / 100 + 0;

/** Plochy k uložení: body na setiny, bez opakovaného posledního bodu a bez zrnek. */
export const shapesOf = (color: string, m: Region): ArtShape[] =>
  m.flatMap((p): ArtShape[] => {
    const rings = p
      .map((r) => r.slice(0, -1).flatMap(([x, y]) => [r2(x), r2(y)]))
      .filter((r) => r.length >= 6 && Math.abs(area2(pointsOf(r))) > 0.02);
    const own = p[0] && Math.abs(area2(p[0].map(([x, y]) => ({ x, y })))) > 0.02;
    return own && rings.length ? [{ color, rings }] : [];
  });

export function pointsOf(ring: readonly number[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) out.push({ x: ring[i] as number, y: ring[i + 1] as number });
  return out;
}
