// Kontrola tvaru dílu bez čísel (navrh-p2b-sablony 4.2, 6.1; PS2 kvádr a zaoblený kvádr, PS3 válec,
// vytažený obrys, profil po dráze). Výřez umí válec a obrys jen s osou z (kruh a obrys v ploše hostitele).
import type { FormulaIssue } from './formula/ast.ts';
import { CYLINDER_SIDES_RANGE } from './shapes.ts';
import {
  CUT_ROLE,
  PART_AXES,
  PART_SHAPE_KINDS,
  type ContourSrc,
  type PartDef,
  type PartShape,
} from './custom-types.ts';

export const isFormula = (v: unknown): boolean =>
  typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

type Out = FormulaIssue[];

function contourIssues(c: ContourSrc | undefined, path: string, out: Out): void {
  if (!c || typeof c !== 'object') {
    out.push({ path, message: 'obrys je { profileId } nebo { points: [[u, v], …] }' });
    return;
  }
  if ('profileId' in c) {
    if (typeof c.profileId !== 'string' || !c.profileId)
      out.push({ path: `${path}.profileId`, message: 'chybí id profilu' });
    return;
  }
  const pts = Array.isArray(c.points) ? c.points : [];
  if (pts.length < 3) out.push({ path: `${path}.points`, message: 'obrys potřebuje aspoň 3 body [u, v]' });
  pts.forEach((q, i) => {
    if (!Array.isArray(q) || q.length !== 2 || !isFormula(q[0]) || !isFormula(q[1]))
      out.push({ path: `${path}.points[${i}]`, message: 'bod je [vzorec, vzorec]' });
  });
  const b = c.bulges;
  if (
    b !== undefined &&
    (!Array.isArray(b) || b.length !== pts.length || b.some((x) => typeof x !== 'number'))
  )
    out.push({ path: `${path}.bulges`, message: 'vyboulení = číslo ke každému bodu' });
}

function pathIssues(s: Extract<PartShape, { kind: 'pathProfile' }>, path: string, out: Out): void {
  if (typeof s.profileId !== 'string' || !s.profileId)
    out.push({ path: `${path}.profileId`, message: 'chybí id profilu' });
  const pts = Array.isArray(s.path) ? s.path : [];
  if (pts.length < 2) out.push({ path: `${path}.path`, message: 'dráha potřebuje aspoň 2 body { x, y, z }' });
  pts.forEach((q, i) => {
    for (const k of ['x', 'y', 'z'] as const)
      if (!isFormula(q?.[k]))
        out.push({ path: `${path}.path[${i}].${k}`, message: 'chybí vzorec nebo číslo' });
  });
  if (s.closed !== undefined && typeof s.closed !== 'boolean')
    out.push({ path: `${path}.closed`, message: 'uzavřená dráha je true / false' });
  if (s.roll !== undefined && !Number.isFinite(s.roll))
    out.push({ path: `${path}.roll`, message: 'natočení je číslo (°)' });
}

function axisIssue(s: { axis?: unknown }, path: string, out: Out): void {
  if (!PART_AXES.includes(s.axis as never))
    out.push({ path: `${path}.axis`, message: `osa „${String(s.axis)}“ – x, y nebo z` });
}

function kindIssues(s: PartShape, path: string, out: Out): void {
  if (s.kind === 'roundedBox' && !isFormula(s.r))
    out.push({ path: `${path}.r`, message: 'chybí zaoblení r' });
  if (s.kind === 'cylinder') {
    axisIssue(s, path, out);
    const [lo, hi] = CYLINDER_SIDES_RANGE;
    if (s.sides !== undefined && !(Number.isInteger(s.sides) && s.sides >= lo && s.sides <= hi))
      out.push({ path: `${path}.sides`, message: `počet stěn ${String(s.sides)} – celé číslo ${lo}…${hi}` });
  }
  if (s.kind === 'extrusion') {
    axisIssue(s, path, out);
    if (s.fit !== 'stretch' && s.fit !== 'exact')
      out.push({ path: `${path}.fit`, message: 'fit je „stretch“ (natáhnout) nebo „exact“ (přesně)' });
    contourIssues(s.contour, `${path}.contour`, out);
  }
  if (s.kind === 'pathProfile') pathIssues(s, path, out);
}

/** Chyby tvaru dílu s cestou `parts[i].shape…`. */
export function shapeIssues(p: PartDef, path: string): FormulaIssue[] {
  const out: Out = [];
  const s = p.shape;
  const at = `${path}.shape`;
  if (!s || !PART_SHAPE_KINDS.includes(s.kind)) {
    out.push({ path: `${at}.kind`, message: `tvar „${String(s?.kind)}“ – ${PART_SHAPE_KINDS.join(', ')}` });
    return out;
  }
  kindIssues(s, at, out);
  if (p.role === CUT_ROLE && (s.kind === 'pathProfile' || ('axis' in s && s.axis !== 'z')))
    out.push({ path: `${at}.kind`, message: 'výřez umí kvádr, válec a obrys s osou z' });
  return out;
}
