// Společné pro tvary dílů šablony (shapes*.ts): výpočet vzorce s hláškou, profil projektu a obrys ze zdroje
// (`ContourSrc`) v jeho vlastních mírách. Chyby s cestou dílu.
import type { Vec2 } from '../geometry/index.ts';
import { ringPolygon, selfCrossAt } from '../profile/contour.ts';
import { profileContour, profileOrigin } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { signedArea } from '../slab/geometry.ts';
import type { ContourSrc, Formula, PathPoint } from './custom-types.ts';
import { FormulaError, issueOf, type FormulaIssue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';

/** Profily projektu (model.profiles) pro obrys a profil po dráze. */
export type TemplateProfiles = Readonly<Record<string, ProfileDef>>;

export interface ShapeCtx {
  readonly path: string;
  readonly scope: FormulaScope;
  readonly profiles: TemplateProfiles;
  readonly issues: FormulaIssue[];
}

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
  const before = c.issues.length;
  const points = src.points.map(([u, v], i) => ({
    x: num(u, `${path}.points[${i}][0]`, c) ?? 0,
    y: num(v, `${path}.points[${i}][1]`, c) ?? 0,
  }));
  if (c.issues.length > before) return null;
  return unbulge({ points, bulges: src.bulges ?? points.map(() => 0) });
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
