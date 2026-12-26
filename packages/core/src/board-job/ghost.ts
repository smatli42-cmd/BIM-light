// Tělesa náhledu úkonu na desce v soustavě projektu.
import { cabinetFrame, toPlan, type CabinetFrame, type LocalBox } from '../cabinet/frame.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { upholsteryGrid } from '../cabinet/upholstery.ts';
import type { CabinetFitting } from '../cabinet/fittings.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { faceFrame } from '../item/face-frame.ts';
import { spotPoint, type FaceSpot } from '../item/face-spot.ts';
import type { Model } from '../model/types.ts';

const at = (f: CabinetFrame, x: number, y: number, z: number): Vec3 => ({ ...toPlan(f, x, y), z: f.z0 + z });

/** Osm rohů kvádru skříně. */
export function boxSolid(m: Model, c: Cabinet, k: LocalBox): Vec3[] {
  const f = cabinetFrame(m, c);
  const [xs, ys, zs] = [
    [k.x, k.x + k.dx],
    [k.y, k.y + k.dy],
    [k.z, k.z + k.dz],
  ];
  return xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => at(f, x, y, z))));
}

/** Trojúhelník v rovině boku (y, z) vytažený o tloušťku. */
export function wedgeSolid(m: Model, c: Cabinet, x: readonly [number, number], tri: readonly Vec2[]): Vec3[] {
  const f = cabinetFrame(m, c);
  return x.flatMap((v) => tri.map((p) => at(f, v, p.x, p.y)));
}

/** Obrys na ploše protažený skrz desku. */
export function throughSolid(m: Model, spot: FaceSpot, ring: readonly Vec2[], thickness: number): Vec3[] {
  const f = faceFrame(m, spot.host, spot.side);
  if (!f) return [];
  return [0, -thickness].flatMap((out) => ring.map((p) => spotPoint(f, spot.side, p.x, p.y, out)));
}

/** Pole čalounění: tělesa a přední čtyřúhelníky. */
export function softSolids(m: Model, c: Cabinet, b: Board, x: CabinetFitting, thickness: number) {
  const f = cabinetFrame(m, c);
  const g = upholsteryGrid(c, b, x);
  const { right, up, out } = g.face;
  const point = (o: Vec3, i: number, j: number, k: number): Vec3 => {
    const on = (a: 'x' | 'y' | 'z') => o[a] + right[a] * i + up[a] * j + out[a] * k;
    return at(f, on('x'), on('y'), on('z'));
  };
  const quad = (o: Vec3, k: number): [Vec3, Vec3, Vec3, Vec3] => [
    point(o, 0, 0, k),
    point(o, g.size.w, 0, k),
    point(o, g.size.w, g.size.h, k),
    point(o, 0, g.size.h, k),
  ];
  const ok = g.size.w > 0 && g.size.h > 0;
  const fields = ok ? g.at.map((o) => quad(o, thickness)) : [];
  return { fields, solids: ok ? g.at.map((o) => [...quad(o, 0), ...quad(o, thickness)]) : [] };
}
