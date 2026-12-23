// Ořez obecného konvexního tělesa dílce spodním lícem střech (fronta A3c-3: pokosové vlysy rámových dvířek).
// Půdorys obálky tělesa se rozdělí podle ploch střechy jako u kvádru (clip.ts) a těleso se v každém kusu ořízne
// svislými stěnami kusu a rovinou jeho plochy – platí i pro úžlabí.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { convexParts } from '../stair/polyline.ts';
import { outward } from '../stair/prism.ts';
import { roofPrisms } from '../wall-roof/prisms.ts';
import { zAt, type RoofFace } from '../wall-roof/underside.ts';
import type { RoofCut } from './clip.ts';

const EPS = 0.5;
type Side = (p: Vec3) => number;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

function clipFace(f: readonly Vec3[], side: Side, cut: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  f.forEach((a, i) => {
    const b = f[(i + 1) % f.length] as Vec3;
    const [sa, sb] = [side(a), side(b)];
    if (sa >= -EPS) out.push(a);
    if (sa >= -EPS ? sb < -EPS : sb >= -EPS) {
      // Roh do tolerance za rovinou: řez vede jím, ne prodloužením hrany mimo dílec.
      const t = Math.min(1, Math.max(0, sa / (sa - sb)));
      const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
      out.push(q);
      cut.push(q);
    }
  });
  return out;
}

/** Víko řezu: body seřazené kolem těžiště v rovině řezu (i svislé). */
function capOf(pts: readonly Vec3[]): Vec3[] | null {
  const u = pts.filter(
    (p, i) => pts.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < EPS) === i,
  );
  if (u.length < 3) return null;
  const s = u.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 });
  const c = { x: s.x / u.length, y: s.y / u.length, z: s.z / u.length };
  const e1 = sub(u[0] as Vec3, c);
  const n = u.slice(1).reduce(
    (best, p) => {
      const k = cross(e1, sub(p, c));
      return dot(k, k) > dot(best, best) ? k : best;
    },
    { x: 0, y: 0, z: 0 },
  );
  const e2 = cross(n, e1);
  const ang = (p: Vec3) => Math.atan2(dot(sub(p, c), e2), dot(sub(p, c), e1));
  return [...u].sort((p, q) => ang(p) - ang(q));
}

/** Konvexní těleso oříznuté poloprostorem `side ≥ 0`; null = nic nezbude. */
function clipBy(faces: readonly (readonly Vec3[])[], side: Side): Vec3[][] | null {
  const all = faces.flat();
  if (all.every((p) => side(p) >= -EPS)) return faces.map((f) => [...f]);
  if (all.every((p) => side(p) < EPS)) return null;
  const cut: Vec3[] = [];
  const kept = faces.map((f) => clipFace(f, side, cut)).filter((f) => f.length >= 3);
  if (!kept.length) return null;
  const cap = capOf(cut);
  return outward(cap ? [...kept, cap] : kept);
}

/** Svislé stěny konvexního kusu půdorysu jako poloprostory (vnitřek kladně). */
function insideOf(q: readonly Vec2[]): Side[] {
  const sgn = Math.sign(signedArea(q)) || 1;
  return q.map((a, i) => {
    const b = q[(i + 1) % q.length] as Vec2;
    return (p: Vec3) => sgn * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  });
}

/** Konvexní těleso dílce pod střechami: kusy těles; `cut` = střecha z dílce něco ubrala. */
export function clipSolidByRoof(solid: Vec3[][], faces: readonly RoofFace[]): RoofCut {
  const pts = solid.flat();
  if (!faces.length || !pts.length) return { pieces: [solid], cut: false };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const zs = pts.map((p) => p.z);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ring: Vec2[] = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  const parts = roofPrisms(faces, [ring], Math.min(...zs), Math.max(...zs), 0);
  const covered = parts.reduce((a, p) => a + Math.abs(signedArea(p.polygon)), 0);
  const whole = Math.abs(covered - (x1 - x0) * (y1 - y0)) <= 1;
  if (whole && parts.every((p) => pts.every((q) => zAt(p.top, q) - q.z >= -EPS)))
    return { pieces: [solid], cut: false };
  const pieces: Vec3[][][] = [];
  for (const p of parts)
    for (const q of convexParts(p.polygon)) {
      let s: Vec3[][] | null = solid;
      for (const side of [...insideOf(q), (r: Vec3) => zAt(p.top, r) - r.z]) {
        s = s && clipBy(s, side);
      }
      if (s) pieces.push(s);
    }
  return { pieces, cut: true };
}
