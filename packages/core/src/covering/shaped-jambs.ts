// Ostění okna s obloukem, šikminou nebo ozubem jako rovinné plošky (O1): každá hrana obrysu po každém zlomu
// ostění jedna ploška, čelo ozubu zvlášť. Plocha tak sedí s ručním výpočtem (obvod po úsečkách × hloubka).
import type { Vec2 } from '../geometry/index.ts';
import type { OpeningFace, RevealStep } from '../reveal/face.ts';
import { v3, type PlaneFrame, type Vec3 } from './frame.ts';
import { difference, intersectPolys, planePolygon, type PlanePolygon } from './polygon.ts';
import type { JambPart } from './surface-types.ts';

export interface JambFacet {
  readonly part: JambPart;
  readonly frame: PlaneFrame;
  readonly polygons: PlanePolygon[];
  /** Výška středu nad ±0,000 (podle ní se vybere zóna stěny). */
  readonly z: number;
  /** Spodní plocha ostění nad předstěnou (`frontSill`). */
  readonly front?: true;
}

const minus = (a: Vec3, b: Vec3): Vec3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 =>
  v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit = (a: Vec3): Vec3 => {
  const l = Math.sqrt(dot(a, a)) || 1;
  return v3(a.x / l, a.y / l, a.z / l);
};

/** Rovina čtyřúhelníku: u po hraně obrysu, normála k místu `toward` (do otvoru). */
function frameOf(a: Vec3, b: Vec3, deep: Vec3, toward: Vec3): PlaneFrame {
  const at = (from: Vec3, to: Vec3): PlaneFrame => {
    const u = unit(minus(to, from));
    const normal = unit(cross(u, minus(deep, from)));
    return { kind: 'plane', origin: from, u, v: cross(normal, u), normal };
  };
  const f = at(a, b);
  return dot(f.normal, minus(toward, a)) >= 0 ? f : at(b, a);
}

const flat = (f: PlaneFrame, q: Vec3): Vec2 => {
  const d = minus(q, f.origin);
  return { x: dot(d, f.u), y: dot(d, f.v) };
};

/** Výškový rozsah plošky nad ±0,000. */
export function heightsOf({ frame: f, polygons }: JambFacet): readonly [number, number] {
  const zs = polygons.flatMap((p) => p.outer.map((q) => f.origin.z + q.x * f.u.z + q.y * f.v.z));
  return [Math.min(...zs), Math.max(...zs)];
}

/** Část plošky mezi výškami `lo` a `hi` nad ±0,000 (zóny obkladu, strop místnosti); vodorovná zůstane celá. */
export function clipHeight(facet: JambFacet, lo: number, hi: number): PlanePolygon[] {
  const { frame: f, polygons } = facet;
  const [z0, z1] = heightsOf(facet);
  const slope = Math.hypot(f.u.z, f.v.z);
  if (slope < 1e-6 || (z0 >= lo - 0.01 && z1 <= hi + 0.01)) return polygons;
  // Směr stoupání v rovině a kolmo k němu; pruh mezi výškami je obdélník přes celou plošku.
  const up = { x: f.u.z / slope, y: f.v.z / slope };
  const far = 1e6;
  const at = (z: number, side: number): Vec2 => {
    const t = (z - f.origin.z) / slope;
    return { x: up.x * t - up.y * side, y: up.y * t + up.x * side };
  };
  return intersectPolys(polygons, planePolygon([at(lo, far), at(lo, -far), at(hi, -far), at(hi, far)]));
}

/** Která část ostění hrana obrysu je. */
function partOf(ring: readonly Vec2[], a: Vec2, b: Vec2): JambPart {
  const [xs, ys] = [ring.map((q) => q.x), ring.map((q) => q.y)];
  const [x0, x1, y0] = [Math.min(...xs), Math.max(...xs), Math.min(...ys)];
  if (Math.abs(a.y - y0) < 0.01 && Math.abs(b.y - y0) < 0.01) return 'sill';
  if (Math.abs(a.x - x0) < 0.01 && Math.abs(b.x - x0) < 0.01) return 'left';
  if (Math.abs(a.x - x1) < 0.01 && Math.abs(b.x - x1) < 0.01) return 'right';
  return 'head';
}

/** Čelo ozubu: rozdíl světlostí před zlomem a za ním v rovině rovnoběžné se stěnou. */
function shoulder(face: OpeningFace, from: RevealStep, to: RevealStep, at: (q: Vec2, v: number) => Vec3) {
  const v = from.vFar;
  const xs = from.far.map((q) => q.x);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [a, b] = [at({ x: x0, y: 0 }, v), at({ x: x1, y: 0 }, v)];
  const out = at({ x: x0, y: 0 }, from.vNear);
  const plane = frameOf(a, b, v3(a.x, a.y, a.z + 1), out);
  const ring = (pts: readonly Vec2[]) => pts.map((q) => flat(plane, at(q, v)));
  const polygons = difference(planePolygon(ring(from.far)), [ring(to.near)]);
  const top = Math.max(...from.far.map((q) => q.y));
  return polygons.length
    ? [{ part: 'head' as const, frame: plane, polygons, z: at({ x: x0, y: top }, v).z }]
    : [];
}

/** Krajní body obrysu ve výšce `y` nad spodkem otvoru; null = obrys tam není. */
function spanAt(ring: readonly Vec2[], y: number): readonly [Vec2, Vec2] | null {
  const xs = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    if (Math.min(a.y, b.y) > y || Math.max(a.y, b.y) < y) return [];
    return a.y === b.y ? [a.x, b.x] : [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)];
  });
  return xs.length
    ? [
        { x: Math.min(...xs), y },
        { x: Math.max(...xs), y },
      ]
    : null;
}

/** Spodní plocha ostění ve výšce `y` nad spodkem otvoru, kde ostění začíná až nad předstěnou (Z4-1). */
export function frontSill(face: OpeningFace, bottom: number, y: number): JambFacet[] {
  const at = (q: Vec2, v: number): Vec3 => {
    const p = face.point(q.x, v);
    return v3(p.x, p.y, bottom + q.y);
  };
  return face.steps.flatMap((s): JambFacet[] => {
    const [near, far] = [spanAt(s.near, y), spanAt(s.far, y)];
    if (!near || !far) return [];
    const [a, b, c, d] = [at(near[0], s.vNear), at(near[1], s.vNear), at(far[1], s.vFar), at(far[0], s.vFar)];
    const frame = frameOf(a, b, d, v3(a.x, a.y, a.z + 1));
    const polygons = planePolygon([a, b, c, d].map((q) => flat(frame, q)));
    return polygons.length ? [{ part: 'sill', frame, polygons, z: a.z, front: true }] : [];
  });
}

/** Plošky ostění od líce k rámu; `bottom` = výška spodku otvoru nad ±0,000. */
export function shapedJambs(face: OpeningFace, bottom: number): JambFacet[] {
  const at = (q: Vec2, v: number): Vec3 => {
    const p = face.point(q.x, v);
    return v3(p.x, p.y, bottom + q.y);
  };
  return face.steps.flatMap((s, k) => {
    const next = face.steps[k + 1];
    const mid = s.near.reduce((m, q) => ({ x: m.x + q.x / s.near.length, y: m.y + q.y / s.near.length }), {
      x: 0,
      y: 0,
    });
    const center = at(mid, s.vNear);
    const sides = s.near.flatMap((q, i): JambFacet[] => {
      const n = (i + 1) % s.near.length;
      const [r, q1, r1] = [s.near[n], s.far[i], s.far[n]];
      if (!r || !q1 || !r1 || Math.hypot(r.x - q.x, r.y - q.y) < 0.01) return [];
      const [a, b, c, d] = [at(q, s.vNear), at(r, s.vNear), at(r1, s.vFar), at(q1, s.vFar)];
      const frame = frameOf(a, b, d, center);
      const polygons = planePolygon([a, b, c, d].map((x) => flat(frame, x)));
      return polygons.length ? [{ part: partOf(s.near, q, r), frame, polygons, z: (a.z + b.z) / 2 }] : [];
    });
    return next ? [...sides, ...shoulder(face, s, next, at)] : sides;
  });
}
