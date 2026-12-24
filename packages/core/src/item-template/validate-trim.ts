// Kontrola lemu a švu bez čísel (STAV-tvary-3d L): díl, po kterém vede, a jeden způsob vedení čáry.
import { CUT_ROLE, PART_AXES, VOID_ROLE, type PartDef } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { didYouMean } from './formula/names.ts';
import type { TrimShape } from './trim-types.ts';
import { isFormula } from './validate-loft.ts';

type Out = FormulaIssue[];

/** Vedení čáry: body, hrana, nebo rovina. */
function wayIssues(s: TrimShape, path: string, out: Out): void {
  const points = Array.isArray(s.path) ? s.path.length : 0;
  if (s.follow !== undefined && s.follow !== 'edge')
    out.push({ path: `${path}.follow`, message: 'follow je jen „edge“ (po vyznačené hraně dílu)' });
  if (s.follow !== undefined && s.plane !== undefined)
    out.push({ path: `${path}.plane`, message: 'zadej buď follow (po hraně), nebo plane (řez rovinou)' });
  if (s.plane !== undefined) {
    if (!PART_AXES.includes(s.plane?.axis as never))
      out.push({ path: `${path}.plane.axis`, message: 'rovina je kolmá k ose x, y nebo z' });
    if (!isFormula(s.plane?.at)) out.push({ path: `${path}.plane.at`, message: 'chybí poloha roviny at' });
  }
  const least = s.plane ? 0 : s.follow ? 1 : s.closed ? 3 : 2;
  if (points < least)
    out.push({
      path: `${path}.path`,
      message: `potřeba aspoň ${least} ${least > 1 ? 'body' : 'bod'} { x, y, z } na povrchu dílu, nebo plane { axis, at }`,
    });
  if (s.curve && (s.follow || s.plane))
    out.push({ path: `${path}.curve`, message: 'curve platí jen pro čáru vedenou body' });
}

export function trimIssues(p: PartDef, s: TrimShape, path: string, out: Out): void {
  if (typeof s.on !== 'string' || !s.on)
    out.push({ path: `${path}.on`, message: 'chybí díl, po kterém lem nebo šev vede (id)' });
  wayIssues(s, path, out);
  if (s.d !== undefined && !isFormula(s.d))
    out.push({ path: `${path}.d`, message: 'průměr lemu není vzorec ani číslo' });
  for (const k of ['curve', 'closed'] as const)
    if (s[k] !== undefined && typeof s[k] !== 'boolean')
      out.push({ path: `${path}.${k}`, message: 'je true / false' });
  if (p.role === VOID_ROLE)
    out.push({ path: `${path}.kind`, message: 'lem odečíst nejde – na drážku použij trubku (tube)' });
}

/** Díl, po kterém lem vede: v šabloně je a má povrch. */
export function trimTargetIssues(p: PartDef, path: string, parts: readonly PartDef[]): FormulaIssue[] {
  const s = p.shape;
  if (s?.kind !== 'trim' || typeof s.on !== 'string' || !s.on) return [];
  const known = parts
    .filter((q) => q.role !== VOID_ROLE && q.role !== CUT_ROLE && q.shape?.kind !== 'trim')
    .map((q) => q.id);
  if (known.includes(s.on)) return [];
  return [
    {
      path: `${path}.shape.on`,
      message: `díl „${s.on}“ s povrchem v šabloně není${didYouMean(s.on, known)}`,
    },
  ];
}
