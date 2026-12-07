// Natočení a vazba mřížky spárořezu (prvky stavby 9): otočení bodů a mnohoúhelníků kolem počátku mřížky,
// posun řady podle vazby (na střih / na půl / na třetinu) a nejbližší rovnocenný počátek (mřížka se
// opakuje po šířce dlaždice a po řadě posunuté o vazbu) – aby křížek počátku ležel u plochy.
import type { Vec2 } from '../geometry/index.ts';
import type { PlanePolygon } from './polygon.ts';
import { TILE_BOND_SHIFT, type TileFormat } from './types.ts';

/** Úhel natočení mřížky v radiánech. */
export const tileAngle = (t: TileFormat): number => (((t.rotation ?? 0) % 360) * Math.PI) / 180;

/** Podíl rozteče, o který se posouvá každá další řada. */
export const bondShift = (t: TileFormat): number => TILE_BOND_SHIFT[t.bond ?? 'stack'];

/** Posun řady `row` (mm) při rozteči `pitch`: zlomková část row · posun, vždy kladná. */
export function rowShift(row: number, shift: number, pitch: number): number {
  if (!shift) return 0;
  const f = (row * shift) % 1;
  return (f < 0 ? f + 1 : f) * pitch;
}

/** Otočení bodu o úhel `a` kolem středu `c`. */
export function rotateAbout(p: Vec2, c: Vec2, a: number): Vec2 {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const x = p.x - c.x;
  const y = p.y - c.y;
  return { x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos };
}

export const rotatePolygon = (p: PlanePolygon, c: Vec2, a: number): PlanePolygon => ({
  outer: p.outer.map((q) => rotateAbout(q, c, a)),
  holes: p.holes.map((h) => h.map((q) => rotateAbout(q, c, a))),
});

/**
 * Počátek mřížky rovnocenný `origin` (stejný vzor), co nejblíž bodu `target`. Mřížka se opakuje po vektoru
 * (rozteč u, 0) a (posun vazby · rozteč u, rozteč v), obojí natočené o úhel typu.
 */
export function nearestOrigin(origin: Vec2, target: Vec2, t: TileFormat): Vec2 {
  const pu = t.width + t.joint;
  const pv = t.height + t.joint;
  const a = tileAngle(t);
  const d = rotateAbout({ x: target.x - origin.x, y: target.y - origin.y }, { x: 0, y: 0 }, -a);
  const kb = Math.round(d.y / pv);
  const ka = Math.round((d.x - kb * bondShift(t) * pu) / pu);
  const step = rotateAbout({ x: ka * pu + kb * bondShift(t) * pu, y: kb * pv }, { x: 0, y: 0 }, a);
  return { x: origin.x + step.x, y: origin.y + step.y };
}
