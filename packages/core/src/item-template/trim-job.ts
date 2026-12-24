// Lem a šev na čísla (STAV-tvary-3d L): vzorce, kopie a zrcadlení; povrch dostane až trim-parts.ts.
import type { Vec3 } from '../covering/frame.ts';
import type { PartDef } from './custom-types.ts';
import { FormulaError, issueOf, type FormulaIssue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';
import type { TrimShape } from './trim-types.ts';

/** Lem nebo šev s čísly, ještě bez povrchu. */
export interface TrimJob {
  readonly part: PartDef;
  readonly shape: TrimShape;
  readonly path: string;
  readonly points: readonly Vec3[];
  readonly at: number;
  readonly d: number;
}

const round = (x: number) => Math.round(x * 10) / 10;

/** Čísla jedné kopie lemu; null = chyba vzorce. */
export function trimJob(
  part: PartDef & { readonly shape: TrimShape },
  path: string,
  scope: FormulaScope,
  i: number,
  issues: FormulaIssue[],
): TrimJob | null {
  const before = issues.length;
  const num = (f: string | number | undefined, where: string): number => {
    if (f === undefined) return 0;
    const v = evaluateNumber(f, scope);
    if (!(v instanceof FormulaError)) return v;
    issues.push(issueOf(`${path}.${where}`, v));
    return 0;
  };
  const { shape } = part;
  const own = (k: 'x' | 'y' | 'z') => num(part[k], k) + i * num(part.repeat?.[`d${k}`], `repeat.d${k}`);
  const o = { x: own('x'), y: own('y'), z: own('z') };
  const points = (shape.path ?? []).map((q, n) => ({
    x: o.x + num(q.x, `shape.path[${n}].x`),
    y: o.y + num(q.y, `shape.path[${n}].y`),
    z: o.z + num(q.z, `shape.path[${n}].z`),
  }));
  const at = shape.plane ? o[shape.plane.axis] + num(shape.plane.at, 'shape.plane.at') : 0;
  const d = num(shape.d, 'shape.d');
  if (shape.d !== undefined && issues.length === before && (d < 0 || d > 60))
    issues.push({ path: `${path}.shape.d`, message: `průměr lemu ${round(d)} – 0 (vypnutý) až 60 mm` });
  return issues.length > before ? null : { part, shape, path, points, at, d };
}

/** Zrcadlená kopie. */
export function mirroredTrim(j: TrimJob, axis: 'x' | 'y', box: { w: number; d: number }): TrimJob {
  const size = axis === 'x' ? box.w : box.d;
  const flip = (p: Vec3): Vec3 => ({ ...p, [axis]: size - p[axis] });
  return { ...j, points: j.points.map(flip), at: j.shape.plane?.axis === axis ? size - j.at : j.at };
}

export interface PlacedTrim {
  readonly job: TrimJob;
  readonly axis?: 'x' | 'y' | undefined;
}

/** Lemy i se zrcadlenými kopiemi; rovina, kterou zrcadlení nepohne, platí pro obě strany sama. */
export const mirroredTrims = (list: readonly PlacedTrim[], box: { w: number; d: number }): TrimJob[] =>
  list.flatMap(({ job, axis }) => {
    if (!axis) return [job];
    const other = mirroredTrim(job, axis, box);
    return !job.points.length && Math.abs(other.at - job.at) < 1e-6 ? [job] : [job, other];
  });
