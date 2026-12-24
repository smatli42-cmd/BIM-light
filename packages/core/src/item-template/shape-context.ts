// Společné pro tvary dílů šablony (shapes*.ts): výpočet vzorce s hláškou, profil projektu a obrys ze zdroje
// (`ContourSrc`) v jeho vlastních mírách. Chyby s cestou dílu.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { ringPolygon, selfCrossAt } from '../profile/contour.ts';
import { profileContour, profileOrigin } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { cleanRing, insetRing } from '../mesh/index.ts';
import { contourFunctionArgs, contourFunctionKind, functionRing } from './contour-functions.ts';
import type {
  ContourFunction,
  ContourOffset,
  ContourSrc,
  Formula,
  PartAxis,
  PathPoint,
} from './custom-types.ts';
import { FormulaError, issueOf, type FormulaIssue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';

/** Profily projektu (model.profiles) pro obrys a profil po dráze. */
export type TemplateProfiles = Readonly<Record<string, ProfileDef>>;

export interface ShapeCtx {
  readonly path: string;
  readonly scope: FormulaScope;
  readonly profiles: TemplateProfiles;
  readonly issues: FormulaIssue[];
  /** Díl se slučuje s jiným: rohy hladkého přechodu se srovnají, aby spoj neměl přeložené plošky. */
  readonly joined?: boolean;
}

/** Bod tvaru se středem v bodě dílu `o`: příčné směry osy z → x, y; y → x, z; x → y, z a výška `w` po ose. */
export const placeOn = (o: Vec3, axis: PartAxis, u: number, v: number, w: number): Vec3 =>
  axis === 'z'
    ? { x: o.x + u, y: o.y + v, z: o.z + w }
    : axis === 'y'
      ? { x: o.x + u, y: o.y + w, z: o.z + v }
      : { x: o.x + w, y: o.y + u, z: o.z + v };

export function num(f: Formula, path: string, c: ShapeCtx): number | null {
  const v = evaluateNumber(f, c.scope);
  if (v instanceof FormulaError) {
    c.issues.push(issueOf(path, v));
    return null;
  }
  return v;
}

export function profileOf(id: string, path: string, c: ShapeCtx): ProfileDef | null {
  const p = c.profiles[id];
  if (!p) c.issues.push({ path, message: `profil ${id} v projektu není (profile.list)` });
  return p ?? null;
}

/** Body s vybouleními hran na lomenou čáru (hustotu oblouků určí tvar). */
export type Unbulge = (c: { points: readonly Vec2[]; bulges: readonly number[] }) => Vec2[];

/** Obrys ze zdroje v jeho vlastních mírách; profil s počátkem v levém dolním rohu obálky. */
export function contourOf(
  src: ContourSrc,
  path: string,
  c: ShapeCtx,
  unbulge: Unbulge = ringPolygon,
): Vec2[] | null {
  if ('profileId' in src) {
    const p = profileOf(src.profileId, `${path}.profileId`, c);
    if (!p) return null;
    const o = profileOrigin(p);
    const ring = unbulge(profileContour(p)).map((q) => ({ x: q.x - o.x, y: q.y - o.y }));
    const [mu, mv] = [Math.min(...ring.map((q) => q.x)), Math.min(...ring.map((q) => q.y))];
    return ring.map((q) => ({ x: q.x - mu, y: q.y - mv }));
  }
  if ('offset' in src) return offsetContour(src, path, c, unbulge);
  const before = c.issues.length;
  if (!('points' in src)) return functionContour(src, path, c);
  const points = src.points.map(([u, v], i) => ({
    x: num(u, `${path}.points[${i}][0]`, c) ?? 0,
    y: num(v, `${path}.points[${i}][1]`, c) ?? 0,
  }));
  if (c.issues.length > before) return null;
  return unbulge({ points, bulges: src.bulges ?? points.map(() => 0) });
}

/** Obrysová funkce s hodnotami ve vzorcích. */
function functionContour(src: ContourFunction, path: string, c: ShapeCtx): Vec2[] | null {
  const kind = contourFunctionKind(src) ?? 'ellipse';
  const before = c.issues.length;
  const values = contourFunctionArgs(src).map((f, i) => num(f, `${path}.${kind}[${i}]`, c) ?? 0);
  if (c.issues.length > before) return null;
  const ring = functionRing(kind, values);
  if (Array.isArray(ring)) return cleanRing(ring);
  c.issues.push({ path: `${path}.${kind}[${ring.index}]`, message: ring.message });
  return null;
}

/** Obrys odsazený o `by` dovnitř (záporné ven). */
function offsetContour(src: ContourOffset, path: string, c: ShapeCtx, unbulge: Unbulge): Vec2[] | null {
  const raw = contourOf(src.offset, `${path}.offset`, c, unbulge);
  const by = num(src.by, `${path}.by`, c);
  if (!raw || by === null) return null;
  const problem = contourProblem(raw);
  const ring = problem ? null : insetRing(cleanRing(raw), by);
  if (ring && !contourProblem(ring)) return cleanRing(ring);
  c.issues.push({
    path: problem ? `${path}.offset` : `${path}.by`,
    message: problem ?? `odsazení ${Math.round(by * 10) / 10} mm se do obrysu nevejde – zmenši ho`,
  });
  return null;
}

export function contourProblem(ring: readonly Vec2[]): string | null {
  if (ring.length < 3) return 'obrys potřebuje aspoň 3 body';
  if (selfCrossAt(ring)) return 'hrany obrysu se kříží';
  return Math.abs(signedArea(ring)) < 1 ? 'obrys má nulovou plochu' : null;
}

/** Body dráhy na čísla, posunuté do počátku dílu; null = chyba vzorce. */
export function pathOf(
  path: readonly PathPoint[],
  at: { readonly x: number; readonly y: number; readonly z: number },
  c: ShapeCtx,
) {
  const before = c.issues.length;
  const pts = path.map((q, i) => {
    const field = `${c.path}.shape.path[${i}]`;
    return {
      x: at.x + (num(q.x, `${field}.x`, c) ?? 0),
      y: at.y + (num(q.y, `${field}.y`, c) ?? 0),
      z: at.z + (num(q.z, `${field}.z`, c) ?? 0),
    };
  });
  return c.issues.length > before ? null : pts;
}
