// Geometrie trámu (S4a): absolutní osa, místní soustava průřezu a těleso (kvádr podél osy). Ze stejného
// tělesa se počítá půdorys, řez, pohled, 3D, IFC i výkaz (základ 4 – nic se neukládá jako kresba).
// Místní soustava: a = osa (začátek → konec), h = „nahoru“ průřezu (svislá rovina osy, u svislého trámu
// sever), l = levý bok při pohledu od začátku ke konci; natočení otočí h a l kolem osy (pravidlo pravé ruky).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Beam, BeamType } from './types.ts';

const sub3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul3 = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len3 = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const norm3 = (a: Vec3): Vec3 => mul3(a, 1 / (len3(a) || 1));

export const beamVec = { sub: sub3, add: add3, mul: mul3, dot: dot3, cross: cross3, len: len3, norm: norm3 };

/** Rozměry průřezu: z typu, neznámý typ = 100 × 100 (chyba v datech se neprojeví pádem kresby). */
export function beamSection(model: Model, b: Beam): { width: number; height: number; type?: BeamType } {
  const t = model.beamTypes[b.typeId];
  return t ? { width: t.width, height: t.height, type: t } : { width: 100, height: 100 };
}

/** Absolutní body osy (z nad ±0,000). */
export function beamAxis(model: Model, b: Beam): { a: Vec3; b: Vec3 } {
  const e = model.storeys[b.storeyId]?.elevation ?? 0;
  return {
    a: { x: b.start.x, y: b.start.y, z: b.start.z + e },
    b: { x: b.end.x, y: b.end.y, z: b.end.z + e },
  };
}

export const beamLength = (b: Pick<Beam, 'start' | 'end'>): number =>
  Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y, b.end.z - b.start.z);

/** Sklon osy od vodorovné (°, 90 = svislý sloupek). */
export function beamSlope(b: Pick<Beam, 'start' | 'end'>): number {
  const run = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  return (Math.atan2(Math.abs(b.end.z - b.start.z), run) * 180) / Math.PI;
}

export interface BeamFrame {
  readonly a: Vec3;
  readonly up: Vec3;
  readonly left: Vec3;
}

/** Místní soustava průřezu (jednotkové vektory). */
export function beamFrame(start: Vec3, end: Vec3, rotationDeg: number): BeamFrame {
  const a = norm3(sub3(end, start));
  const world = Math.abs(a.z) > 0.9999 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
  const up0 = norm3(sub3(world, mul3(a, dot3(world, a))));
  const t = (rotationDeg * Math.PI) / 180;
  const up = norm3(add3(mul3(up0, Math.cos(t)), mul3(cross3(a, up0), Math.sin(t))));
  return { a, up, left: cross3(up, a) };
}

/** Rozsah průřezu v soustavě (l, h) podle zarovnání k ose. */
function sectionRange(b: Beam, w: number, h: number) {
  const hr = b.vAlign === 'top' ? [-h, 0] : b.vAlign === 'bottom' ? [0, h] : [-h / 2, h / 2];
  const lr = b.hAlign === 'left' ? [-w, 0] : b.hAlign === 'right' ? [0, w] : [-w / 2, w / 2];
  return { l0: lr[0] as number, l1: lr[1] as number, h0: hr[0] as number, h1: hr[1] as number };
}

/** Rohy průřezu v pořadí proti směru hodin (pohled proti ose). */
function ring(p: Vec3, f: BeamFrame, r: ReturnType<typeof sectionRange>): Vec3[] {
  const at = (l: number, h: number) => add3(add3(p, mul3(f.left, l)), mul3(f.up, h));
  return [at(r.l0, r.h0), at(r.l1, r.h0), at(r.l1, r.h1), at(r.l0, r.h1)];
}

export interface BeamSolid {
  /** Rohy průřezu na začátku a na konci (4 + 4). */
  readonly startRing: readonly Vec3[];
  readonly endRing: readonly Vec3[];
  readonly frame: BeamFrame;
  readonly axis: { readonly a: Vec3; readonly b: Vec3 };
}

export function beamSolid(model: Model, b: Beam): BeamSolid {
  const axis = beamAxis(model, b);
  const { width, height } = beamSection(model, b);
  const frame = beamFrame(axis.a, axis.b, b.rotation);
  const r = sectionRange(b, width, height);
  return { startRing: ring(axis.a, frame, r), endRing: ring(axis.b, frame, r), frame, axis };
}

/** Stěny tělesa jako mnohoúhelníky (2 čela + 4 boky). */
export function beamFaces(s: BeamSolid): Vec3[][] {
  const [p, q] = [s.startRing, s.endRing];
  const sides = [0, 1, 2, 3].map((i) => {
    const j = (i + 1) % 4;
    return [p[i] as Vec3, p[j] as Vec3, q[j] as Vec3, q[i] as Vec3];
  });
  return [[...p].reverse(), [...q], ...sides];
}

/** Trojúhelníky tělesa (3D, IFC). */
export function beamTriangles(s: BeamSolid): [Vec3, Vec3, Vec3][] {
  return beamFaces(s).flatMap((f) => [
    [f[0], f[1], f[2]] as [Vec3, Vec3, Vec3],
    [f[0], f[2], f[3]] as [Vec3, Vec3, Vec3],
  ]);
}

/** Ořízne mnohoúhelník poloprostorem fn(p) ≥ 0 (Sutherland–Hodgman). */
function clipPoly(poly: readonly Vec3[], fn: (p: Vec3) => number): Vec3[] {
  const out: Vec3[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length] as Vec3;
    const [fp, fq] = [fn(p), fn(q)];
    if (fp >= 0) out.push(p);
    if (fp >= 0 !== fq >= 0) out.push(add3(p, mul3(sub3(q, p), fp / (fp - fq))));
  });
  return out;
}

/** Vrcholy části tělesa v průniku poloprostorů fn ≥ 0 (konvexní těleso → stačí oříznout stěny). */
export function clippedPoints(s: BeamSolid, fns: readonly ((p: Vec3) => number)[]): Vec3[] {
  return beamFaces(s).flatMap((f) =>
    fns.reduce<Vec3[]>((poly, fn) => (poly.length ? clipPoly(poly, fn) : poly), f),
  );
}

/** Konvexní obal bodů v rovině (proti směru hodin), Andrewův algoritmus. */
export function hull2(pts: readonly Vec2[]): Vec2[] {
  const ps = [...pts].sort((p, q) => p.x - q.x || p.y - q.y);
  if (ps.length < 3) return ps;
  const cr = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: readonly Vec2[]) => {
    const h: Vec2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cr(h[h.length - 2] as Vec2, h[h.length - 1] as Vec2, p) <= 1e-9) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  const out = [...half(ps), ...half([...ps].reverse())];
  return out.length >= 3 ? out : [];
}

/** Objem trámu (mm³) = průřez × délka osy (rovné řezy čel kolmo k ose). */
export function beamVolume(model: Model, b: Beam): number {
  const { width, height } = beamSection(model, b);
  return width * height * beamLength(b);
}
