// Tvary dílů PS3 na tělesa (navrh-p2b-sablony 4.2, 8): válec vepsaný do kvádru dílu (počet stěn `sides`),
// vytažený obrys (natažený do obdélníku dílu, nebo v přesných mírách; nekonvexní obrys = víc konvexních kusů)
// a profil knihovny po dráze (stejný výpočet jako profilový dílec atypu). Výstup: konvexní hranoly
// v soustavě kusu (a = podstava, b = druhá podstava) a obálka dílu; chyby s cestou dílu.
import { partSegments } from '../cabinet/profile-part-solids.ts';
import type { CabinetProfilePart } from '../cabinet/profile-part.ts';
import type { Vec3 } from '../covering/frame.ts';
import { convexOf } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { ringPolygon, selfCrossAt } from '../profile/contour.ts';
import { profileContour, profileOrigin } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { FormulaError, issueOf, type FormulaIssue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';
import type { ContourSrc, Formula, PartAxis, PartShape } from './custom-types.ts';

/** Konvexní hranol v soustavě kusu: podstavy a, b se stejným počtem bodů. */
export interface SolidPiece {
  readonly a: readonly Vec3[];
  readonly b: readonly Vec3[];
}

/** Profily projektu (model.profiles) pro obrys a profil po dráze. */
export type TemplateProfiles = Readonly<Record<string, ProfileDef>>;

/** Kvádr dílu (počátek + rozměry) v soustavě kusu. */
export interface PartBox {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
}

/** Tvar dílu na tělesa: obálka, hranoly, obrys v půdorysu (válec a obrys s osou z), kruh. */
export interface ShapeGeometry {
  readonly box: PartBox;
  readonly pieces: readonly SolidPiece[];
  readonly outline?: readonly Vec2[];
  readonly round?: boolean;
}

/** Výchozí počet stěn válce (navrh-p2b-sablony 8) a rozsah. */
export const CYLINDER_SIDES = 24;
export const CYLINDER_SIDES_RANGE = [8, 64] as const;

interface Ctx {
  readonly path: string;
  readonly scope: FormulaScope;
  readonly profiles: TemplateProfiles;
  readonly issues: FormulaIssue[];
}

/** Rovina kolmá k ose: (u, v) a poloha po ose w → bod kusu. */
const toVec = (axis: PartAxis, u: number, v: number, w: number): Vec3 =>
  axis === 'z' ? { x: u, y: v, z: w } : axis === 'y' ? { x: u, y: w, z: v } : { x: w, y: u, z: v };

/** Kvádr dílu v rovině osy: počátek a rozměry (u, v) a úsek po ose (w). */
function frameOf(b: PartBox, axis: PartAxis) {
  if (axis === 'z') return { u0: b.x, v0: b.y, du: b.dx, dv: b.dy, w0: b.z, dw: b.dz };
  if (axis === 'y') return { u0: b.x, v0: b.z, du: b.dx, dv: b.dz, w0: b.y, dw: b.dy };
  return { u0: b.y, v0: b.z, du: b.dy, dv: b.dz, w0: b.x, dw: b.dx };
}

/** Obrys (u, v) vytažený po ose v úseku w0…w0 + dw na konvexní hranoly. */
function extrude(axis: PartAxis, ring: readonly Vec2[], w0: number, dw: number): SolidPiece[] {
  return convexOf(ring).map((poly) => ({
    a: poly.map((q) => toVec(axis, q.x, q.y, w0)),
    b: poly.map((q) => toVec(axis, q.x, q.y, w0 + dw)),
  }));
}

function boxOfPoints(pts: readonly Vec3[]): PartBox {
  const lo = (k: 'x' | 'y' | 'z') => Math.min(...pts.map((p) => p[k]));
  const hi = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((p) => p[k]));
  return {
    x: lo('x'),
    y: lo('y'),
    z: lo('z'),
    dx: hi('x') - lo('x'),
    dy: hi('y') - lo('y'),
    dz: hi('z') - lo('z'),
  };
}

function cylinder(b: PartBox, axis: PartAxis, sides: number): ShapeGeometry {
  const f = frameOf(b, axis);
  const r = Math.min(f.du, f.dv) / 2;
  const [cu, cv] = [f.u0 + f.du / 2, f.v0 + f.dv / 2];
  const ring = Array.from({ length: sides }, (_, i) => {
    const t = (2 * Math.PI * i) / sides;
    return { x: cu + r * Math.cos(t), y: cv + r * Math.sin(t) };
  });
  return {
    box: b,
    pieces: [
      {
        a: ring.map((q) => toVec(axis, q.x, q.y, f.w0)),
        b: ring.map((q) => toVec(axis, q.x, q.y, f.w0 + f.dw)),
      },
    ],
    ...(axis === 'z' && { outline: ring, round: true }),
  };
}

function num(f: Formula, path: string, c: Ctx): number | null {
  const v = evaluateNumber(f, c.scope);
  if (v instanceof FormulaError) {
    c.issues.push(issueOf(path, v));
    return null;
  }
  return v;
}

function profileOf(id: string, path: string, c: Ctx): ProfileDef | null {
  const p = c.profiles[id];
  if (!p) c.issues.push({ path, message: `profil ${id} v projektu není (profile.list)` });
  return p ?? null;
}

/** Obrys ze zdroje v jeho vlastních mírách; profil s počátkem v levém dolním rohu obálky. */
function contourOf(src: ContourSrc, path: string, c: Ctx): Vec2[] | null {
  if ('profileId' in src) {
    const p = profileOf(src.profileId, `${path}.profileId`, c);
    if (!p) return null;
    const o = profileOrigin(p);
    const ring = ringPolygon(profileContour(p)).map((q) => ({ x: q.x - o.x, y: q.y - o.y }));
    const [mu, mv] = [Math.min(...ring.map((q) => q.x)), Math.min(...ring.map((q) => q.y))];
    return ring.map((q) => ({ x: q.x - mu, y: q.y - mv }));
  }
  const before = c.issues.length;
  const points = src.points.map(([u, v], i) => ({
    x: num(u, `${path}.points[${i}][0]`, c) ?? 0,
    y: num(v, `${path}.points[${i}][1]`, c) ?? 0,
  }));
  if (c.issues.length > before) return null;
  return ringPolygon({ points, bulges: src.bulges ?? points.map(() => 0) });
}

function contourProblem(ring: readonly Vec2[]): string | null {
  if (ring.length < 3) return 'obrys potřebuje aspoň 3 body';
  if (selfCrossAt(ring)) return 'hrany obrysu se kříží';
  return Math.abs(signedArea(ring)) < 1 ? 'obrys má nulovou plochu' : null;
}

function extrusion(b: PartBox, s: Extract<PartShape, { kind: 'extrusion' }>, c: Ctx): ShapeGeometry | null {
  const path = `${c.path}.shape.contour`;
  const raw = contourOf(s.contour, path, c);
  if (!raw) return null;
  const problem = contourProblem(raw);
  if (problem) {
    c.issues.push({ path, message: problem });
    return null;
  }
  const f = frameOf(b, s.axis);
  const us = raw.map((q) => q.x);
  const vs = raw.map((q) => q.y);
  const [mu, mv] = [Math.min(...us), Math.min(...vs)];
  const [su, sv] = [Math.max(...us) - mu, Math.max(...vs) - mv];
  const ring =
    s.fit === 'stretch'
      ? raw.map((q) => ({ x: f.u0 + ((q.x - mu) / su) * f.du, y: f.v0 + ((q.y - mv) / sv) * f.dv }))
      : raw.map((q) => ({ x: f.u0 + q.x, y: f.v0 + q.y }));
  const ccw = signedArea(ring) > 0 ? ring : [...ring].reverse();
  const pieces = extrude(s.axis, ccw, f.w0, f.dw);
  const box = boxOfPoints(pieces.flatMap((p) => [...p.a, ...p.b]));
  return { box, pieces, ...(s.axis === 'z' && { outline: ccw }) };
}

function pathProfile(
  b: PartBox,
  s: Extract<PartShape, { kind: 'pathProfile' }>,
  c: Ctx,
): ShapeGeometry | null {
  const p = profileOf(s.profileId, `${c.path}.shape.profileId`, c);
  const before = c.issues.length;
  const pts = s.path.map((q, i) => {
    const at = `${c.path}.shape.path[${i}]`;
    return {
      x: b.x + (num(q.x, `${at}.x`, c) ?? 0),
      y: b.y + (num(q.y, `${at}.y`, c) ?? 0),
      z: b.z + (num(q.z, `${at}.z`, c) ?? 0),
    };
  });
  if (!p || c.issues.length > before) return null;
  const part = {
    id: '',
    name: '',
    role: 'plinth',
    profileId: s.profileId,
    path: pts,
    closed: s.closed,
    roll: s.roll,
  };
  const pieces = partSegments(part as CabinetProfilePart, p).flatMap((g) =>
    g.pieces.map((pc) => ({ a: pc.start, b: pc.end })),
  );
  if (!pieces.length) {
    c.issues.push({ path: `${c.path}.shape.path`, message: 'dráha nemá délku' });
    return null;
  }
  return { box: boxOfPoints(pieces.flatMap((q) => [...q.a, ...q.b])), pieces };
}

/** Tělesa tvaru PS3 (válec, vytažený obrys, profil po dráze); kvádr a zaoblený kvádr = null bez chyby. */
export function shapeGeometry(shape: PartShape, b: PartBox, ctx: Ctx): ShapeGeometry | null {
  if (shape.kind === 'cylinder') return cylinder(b, shape.axis, shape.sides ?? CYLINDER_SIDES);
  if (shape.kind === 'extrusion') return extrusion(b, shape, ctx);
  if (shape.kind === 'pathProfile') return pathProfile(b, shape, ctx);
  return null;
}
