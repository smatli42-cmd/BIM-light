// Tvar okna v pohledu (x zleva doprava při pohledu ze strany otvírání, z zdola, mm): obrys stavebního
// otvoru, rámu a polí. Všechny tvary jsou konvexní, proto ořez pole tvarem a zúžení o profil stačí
// jednoduché (Sutherland–Hodgman, posun hran). Oblouky po úsecích.
import type { Vec2 } from '../geometry/index.ts';
import type { GridRect } from '../panel-grid/types.ts';
import type { WindowShape } from './types.ts';

/** Počet úseků oblouku / kruhu. */
export const ARC_SEGMENTS = 24;

/** Bod v rovině okna (x, z) – jako Vec2 s y = z. */
export type ViewPoint = Vec2;

function arc(cx: number, cz: number, rx: number, rz: number, a0: number, a1: number, n: number): Vec2[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return { x: cx + rx * Math.cos(a), y: cz + rz * Math.sin(a) };
  });
}

/** Horní hrana tvaru zprava doleva (u kruhu celý obrys). */
function topEdge(shape: WindowShape, r: GridRect): Vec2[] {
  const w = r.x1 - r.x0;
  const h = r.z1 - r.z0;
  const cx = (r.x0 + r.x1) / 2;
  switch (shape.kind) {
    case 'rect':
      return [
        { x: r.x1, y: r.z1 },
        { x: r.x0, y: r.z1 },
      ];
    case 'arch': {
      const rise = Math.min(w / 2, h);
      return arc(cx, r.z1 - rise, w / 2, rise, 0, Math.PI, ARC_SEGMENTS);
    }
    case 'segment': {
      // Kružnice přes (x0, z1 − rise), vrchol a (x1, z1 − rise).
      const rise = Math.max(1, Math.min(shape.rise, w / 2, h));
      const R = (rise * rise + (w / 2) ** 2) / (2 * rise);
      const half = Math.asin(w / 2 / R);
      return arc(cx, r.z1 - R, R, R, Math.PI / 2 - half, Math.PI / 2 + half, ARC_SEGMENTS);
    }
    case 'slope': {
      const rise = Math.max(0, Math.min(shape.rise, h - 1));
      const left = shape.high === 'left' ? r.z1 : r.z1 - rise;
      const right = shape.high === 'left' ? r.z1 - rise : r.z1;
      return [
        { x: r.x1, y: right },
        { x: r.x0, y: left },
      ];
    }
    case 'round':
      return arc(
        cx,
        (r.z0 + r.z1) / 2,
        w / 2,
        h / 2,
        -Math.PI / 2,
        (3 * Math.PI) / 2,
        ARC_SEGMENTS * 2,
      ).slice(0, -1);
  }
}

/** Obrys tvaru v obdélníku `r` (proti směru hodinových ručiček, začíná vlevo dole). */
export function shapeOutline(shape: WindowShape, r: GridRect): Vec2[] {
  if (shape.kind === 'round') return topEdge(shape, r);
  return [{ x: r.x0, y: r.z0 }, { x: r.x1, y: r.z0 }, ...topEdge(shape, r)];
}

const cross = (a: Vec2, b: Vec2, p: Vec2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

/** Průnik konvexního (nebo libovolného) mnohoúhelníku `subject` s konvexním `clip` (proti směru hodin). */
export function clipConvex(subject: readonly Vec2[], clip: readonly Vec2[]): Vec2[] {
  let out = [...subject];
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i] as Vec2;
    const b = clip[(i + 1) % clip.length] as Vec2;
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j] as Vec2;
      const q = input[(j + 1) % input.length] as Vec2;
      const cp = cross(a, b, p);
      const cq = cross(a, b, q);
      if (cp >= 0) out.push(p);
      if (cp >= 0 !== cq >= 0) {
        const t = cp / (cp - cq);
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
    }
  }
  return dedupe(out);
}

function dedupe(pts: Vec2[]): Vec2[] {
  return pts.filter((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    return pts.length < 2 || Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
}

export const rectPolygon = (r: GridRect): Vec2[] => [
  { x: r.x0, y: r.z0 },
  { x: r.x1, y: r.z0 },
  { x: r.x1, y: r.z1 },
  { x: r.x0, y: r.z1 },
];

/**
 * Konvexní mnohoúhelník zúžený dovnitř: hrana i o `dist(i)` (hrana od bodu i k i+1). Stejný počet bodů
 * jako vstup – bod i vnitřního odpovídá bodu i vnějšího (pro prstenec rámu po čtyřúhelnících).
 */
export function insetConvex(poly: readonly Vec2[], dist: (i: number) => number): Vec2[] {
  const n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const d = dist(i);
    return { p: { x: a.x + nx * d, y: a.y + ny * d }, d: { x: (b.x - a.x) / len, y: (b.y - a.y) / len } };
  });
  return poly.map((v, i) => {
    const l1 = lines[(i - 1 + n) % n] as (typeof lines)[number];
    const l2 = lines[i] as (typeof lines)[number];
    const den = l1.d.x * l2.d.y - l1.d.y * l2.d.x;
    if (Math.abs(den) < 1e-9) return l2.p;
    const t = ((l2.p.x - l1.p.x) * l2.d.y - (l2.p.y - l1.p.y) * l2.d.x) / den;
    return { x: l1.p.x + l1.d.x * t, y: l1.p.y + l1.d.y * t };
  });
}

/** Je hrana i (od bodu i k i+1) spodní vodorovná? */
export const isBottomEdge = (poly: readonly Vec2[], i: number): boolean => {
  const a = poly[i] as Vec2;
  const b = poly[(i + 1) % poly.length] as Vec2;
  const minZ = Math.min(...poly.map((p) => p.y));
  return Math.abs(a.y - minZ) < 1e-6 && Math.abs(b.y - minZ) < 1e-6;
};

/** Šířka tvaru (od, do) ve výšce z, nebo null nad tvarem. */
export function rangeAt(outline: readonly Vec2[], z: number): [number, number] | null {
  const xs: number[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec2;
    if ((a.y <= z && b.y >= z) || (b.y <= z && a.y >= z)) {
      xs.push(
        Math.abs(b.y - a.y) < 1e-9 ? Math.min(a.x, b.x) : a.x + ((z - a.y) / (b.y - a.y)) * (b.x - a.x),
      );
      if (Math.abs(b.y - a.y) < 1e-9) xs.push(Math.max(a.x, b.x));
    }
  });
  if (xs.length < 2) return null;
  return [Math.min(...xs), Math.max(...xs)];
}
