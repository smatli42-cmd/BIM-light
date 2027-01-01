// Čela podhledu vikýře (docs/navrh-podkrovi-detaily.md 4): výška v rozích obrysu je uložená, po straně se mění rovně.
// Strana bočnice pod šikminou má čelo trojúhelníkové, zadní obdélníkové.
import type { Vec3 } from '../covering/frame.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { outwardMesh } from '../mesh/check.ts';
import { facesMesh } from '../mesh/crease.ts';
import type { TriMesh } from '../mesh/types.ts';
import { offsetChain, type Chain } from './edge-chain.ts';
import { toSegment } from './segments.ts';
import type { CeilingOutline } from './types.ts';

type Own = Extract<CeilingOutline, { kind: 'own' }>;

/** Výška čela na začátku a konci kusu a → b obrysu (mm); 0 = čelo tu není. */
export function risesAlong(o: Own, a: Vec2, b: Vec2): [number, number] {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const n = o.points.length;
  const sides = o.points.map((p, i) => [p, o.points[(i + 1) % n] as Vec2] as const);
  const side = sides.find((s) => toSegment(mid, [s[0], s[1]]) < 1);
  if (!side) return [0, 0];
  const [p, q] = side;
  const rise = (v: Vec2) => o.rises?.find((r) => dist(r.at, v) < 1)?.rise ?? 0;
  const [h0, h1] = [rise(p), rise(q)];
  const at = (v: Vec2) => h0 + ((h1 - h0) * dist(p, v)) / (dist(p, q) || 1);
  return [at(a), at(b)];
}

/** Deska čela tloušťky x0–x1 nad výškou `bottom`, horní hrana stoupá od první do druhé výšky. */
export function slantedBoard(
  c: Chain,
  part: { readonly x0: number; readonly x1: number; readonly z0?: number },
  bottom: number,
  [h0, h1]: readonly [number, number],
): TriMesh {
  // Čelo stojí na desce podhledu; kde je nižší než deska, není.
  const foot = part.z0 ?? 0;
  const cut = (p: Vec2, q: Vec2, h: number, k: number): Vec2 => {
    const t = h < foot ? (foot - h) / (k - h) : 0;
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
  };
  const ends = (x: number): [Vec2, Vec2] => {
    const [a, b] = offsetChain(c, x) as [Vec2, Vec2];
    return [cut(a, b, h0, h1), cut(b, a, h1, h0)];
  };
  const [[a0, b0], [a1, b1]] = [ends(part.x0), ends(part.x1)];
  const [t0, t1] = [Math.max(h0, foot), Math.max(h1, foot)];
  const at = (p: Vec2, h: number): Vec3 => ({ ...p, z: bottom + h });
  const faces: Vec3[][] = [
    [at(a0, foot), at(a1, foot), at(b1, foot), at(b0, foot)],
    [at(a0, t0), at(b0, t1), at(b1, t1), at(a1, t0)],
    [at(a0, foot), at(b0, foot), at(b0, t1), at(a0, t0)],
    [at(a1, foot), at(a1, t0), at(b1, t1), at(b1, foot)],
    [at(a0, foot), at(a0, t0), at(a1, t0), at(a1, foot)],
    [at(b0, foot), at(b1, foot), at(b1, t1), at(b0, t1)],
  ];
  const gap = (p: Vec3, q: Vec3) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  // U nulové výšky splynou dva body: ze čtverce je trojúhelník, nebo plocha zanikne.
  const clean = faces
    .map((f) => f.filter((p, i) => gap(p, f[(i + 1) % f.length] as Vec3) > 0.01))
    .filter((f) => f.length > 2);
  return outwardMesh(facesMesh(clean));
}
