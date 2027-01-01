// Otvor ve střeše (základ 19, rozhodnutí prvky stavby 15): stejný prvek jako otvor v desce (SlabOpening,
// IfcOpeningElement) s hostitelem střechou – svislý řez obrysem v půdorysu (vikýř, komín, prostup; Revit
// Dormer Opening řeže svisle). Tělesa vrstev střechy (solids.ts) se rozdělí na kusy mimo otvor: každá hrana
// konvexního obrysu otvoru odřízne část tělesa svislou rovinou. Kus má dál spodní a horní plochu se
// stejným počtem vrcholů (vykousnutý obrys po konvexních kusech, hole-shape.ts), takže 3D, řez i IFC čtou kusy stejně jako celá tělesa. Jen výpočet.
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import { holeShape, type HoleShape } from './hole-shape.ts';
import type { RoofSolid } from './solids.ts';

/**
 * Svislé otvory ve střeše v půdorysu po konvexních kusech (proti směru hodin) – pro řezání těles a úseček; kolmé –
 * roof-window/cut.ts.
 */
export const roofHoles = (model: Model, roofId: Id): (readonly Vec2[])[] =>
  roofHoleList(model, roofId).flatMap((h) => h.parts);

/** Skutečné obrysy svislých otvorů (i vykousnuté). */
export const roofHoleOutlines = (model: Model, roofId: Id): (readonly Vec2[])[] =>
  roofHoleList(model, roofId).map((h) => h.outline);

/** Svislé otvory střechy i s otvorem, ze kterého jsou. */
export function roofHoleList(model: Model, roofId: Id): ({ opening: SlabOpening } & HoleShape)[] {
  return Object.values(model.slabOpenings ?? {})
    .filter((o) => !o.roofPlace && o.hostIds.includes(roofId) && o.outline.length >= 3)
    .flatMap((opening) => {
      const shape = holeShape(opening.outline);
      return shape ? [{ opening, ...shape }] : [];
    });
}

/** Rovina řezu: ponechá se strana n·p ≥ c (svislá rovina z půdorysu má n.z = 0, kolmý otvor obecnou). */
export interface Cut {
  readonly n: { readonly x: number; readonly y: number; readonly z?: number };
  readonly c: number;
}

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

const side = (k: Cut, p: Vec3) => k.n.x * p.x + k.n.y * p.y + (k.n.z ?? 0) * p.z - k.c;

/** Průsečík úsečky a→b s rovinou řezu (parametr omezený na 0–1). */
function hit(k: Cut, a: Vec3, b: Vec3): Vec3 {
  const sa = side(k, a);
  const sb = side(k, b);
  const t = Math.abs(sa - sb) < 1e-12 ? 0.5 : sa / (sa - sb);
  return lerp3(a, b, Math.min(1, Math.max(0, t)));
}

/** Vzdálenost od roviny řezu (mm), pod kterou v ní bod leží. */
const TOUCH = 1e-6;

/**
 * Ořízne těleso (spodní a horní plocha se stejným počtem vrcholů) rovinou; spodek a vršek se ořezávají
 * společně (o straně rozhoduje střed spojnice spodního a horního vrcholu), nový bok leží v rovině řezu.
 */
export function clipSolid(
  bottom: readonly Vec3[],
  top: readonly Vec3[],
  k: Cut,
): { bottom: Vec3[]; top: Vec3[] } {
  const n = bottom.length;
  const ob: Vec3[] = [];
  const ot: Vec3[] = [];
  const sides = bottom.map((b, i) => side(k, lerp3(b, top[i] as Vec3, 0.5)));
  // Těleso, které se roviny jen dotýká: průsečík s hranou ležící v rovině by padl kamkoli po ní (podle zaokrouhlení).
  if (sides.every((d) => d < TOUCH)) return { bottom: [], top: [] };
  if (sides.every((d) => d > -TOUCH)) return { bottom: [...bottom], top: [...top] };
  const inside = (i: number) => (sides[i] as number) >= 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [bi, bj, ti, tj] = [bottom[i], bottom[j], top[i], top[j]] as [Vec3, Vec3, Vec3, Vec3];
    if (inside(i)) {
      ob.push(bi);
      ot.push(ti);
    }
    if (inside(i) !== inside(j)) {
      ob.push(hit(k, bi, bj));
      ot.push(hit(k, ti, tj));
    }
  }
  return { bottom: ob, top: ot };
}

const area = (pts: readonly Vec3[]) => Math.abs(signedArea(pts.map((p) => ({ x: p.x, y: p.y }))));

/** Hrany konvexního otvoru jako přímky s normálou ven z otvoru. */
function holeCuts(hole: readonly Vec2[]): Cut[] {
  return hole.map((a, i) => {
    const b = hole[(i + 1) % hole.length] as Vec2;
    const d = sub(b, a);
    const len = Math.hypot(d.x, d.y) || 1;
    const n = { x: d.y / len, y: -d.x / len, z: 0 };
    return { n, c: n.x * a.x + n.y * a.y };
  });
}

const flip = (k: Cut): Cut => ({ n: { x: -k.n.x, y: -k.n.y, z: -(k.n.z ?? 0) }, c: -k.c });

/** Překrývá se půdorys tělesa s otvorem? (rychlý test obdélníků + hrany odděleni) */
function touches(s: Pick<RoofSolid, 'bottom' | 'top'>, cuts: readonly Cut[]): boolean {
  const pts = [...s.bottom, ...s.top];
  return !cuts.some((k) => pts.every((p) => side(k, p) >= -1e-6));
}

/** Těleso bez části uvnitř konvexního otvoru = kusy (kus i: vně hrany i, uvnitř hran 0…i−1). */
function cutOne<T extends Pick<RoofSolid, 'bottom' | 'top'>>(s: T, hole: readonly Vec2[]): T[] {
  return signedArea(hole) < 0 ? [s] : cutByPlanes(s, holeCuts(hole));
}

/** Těleso bez části uvnitř konvexního tělesa otvoru zadaného rovinami (normály ven z otvoru). */
export function cutByPlanes<T extends Pick<RoofSolid, 'bottom' | 'top'>>(s: T, cuts: readonly Cut[]): T[] {
  if (!touches(s, cuts)) return [s];
  const out: T[] = [];
  let rest: { bottom: Vec3[]; top: Vec3[] } = { bottom: [...s.bottom], top: [...s.top] };
  for (const k of cuts) {
    const piece = clipSolid(rest.bottom, rest.top, k);
    if (piece.bottom.length >= 3 && area(piece.top) > 1) out.push({ ...s, ...piece });
    rest = clipSolid(rest.bottom, rest.top, flip(k));
    if (rest.bottom.length < 3) break;
  }
  return out;
}

/** Tělesa vrstev bez otvorů ve střeše. */
export function cutRoofSolids<T extends Pick<RoofSolid, 'bottom' | 'top'>>(
  solids: readonly T[],
  holes: readonly (readonly Vec2[])[],
): T[] {
  let out = [...solids];
  for (const h of holes) out = out.flatMap((s) => cutOne(s, h));
  return out;
}

/** Je bod uvnitř konvexního otvoru? */
export const insideHole = (hole: readonly Vec2[], p: Vec2): boolean =>
  hole.every((a, i) => cross(sub(hole[(i + 1) % hole.length] as Vec2, a), sub(p, a)) > 0);
