// Kontrola tvaru dílu bez čísel (navrh-p2b-sablony 4.2, 6.1; PS2 kvádr a zaoblený kvádr, PS3 válec,
// vytažený obrys, profil po dráze; navrh-3d-tvary T2 rotace a trubka). Výřez umí válec a obrys jen s osou z (kruh a obrys v ploše hostitele).
import type { FormulaIssue } from './formula/ast.ts';
import { ROUND_SEGMENTS_RANGE } from '../mesh/index.ts';
import { CYLINDER_SIDES_RANGE } from './shapes.ts';
import {
  CUT_ROLE,
  PART_AXES,
  PART_SHAPE_KINDS,
  type ContourSrc,
  type Formula,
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

/** Body dráhy (profil po dráze, trubka). */
function pathIssues(s: { readonly path?: unknown }, path: string, out: Out): void {
  const pts: readonly Partial<Record<'x' | 'y' | 'z', unknown>>[] = Array.isArray(s.path) ? s.path : [];
  if (pts.length < 2) out.push({ path: `${path}.path`, message: 'dráha potřebuje aspoň 2 body { x, y, z }' });
  pts.forEach((q, i) => {
    for (const k of ['x', 'y', 'z'] as const)
      if (!isFormula(q?.[k]))
        out.push({ path: `${path}.path[${i}].${k}`, message: 'chybí vzorec nebo číslo' });
  });
}

function pathProfileIssues(s: Extract<PartShape, { kind: 'pathProfile' }>, path: string, out: Out): void {
  if (typeof s.profileId !== 'string' || !s.profileId)
    out.push({ path: `${path}.profileId`, message: 'chybí id profilu' });
  pathIssues(s, path, out);
  if (s.closed !== undefined && typeof s.closed !== 'boolean')
    out.push({ path: `${path}.closed`, message: 'uzavřená dráha je true / false' });
  if (s.roll !== undefined && !Number.isFinite(s.roll))
    out.push({ path: `${path}.roll`, message: 'natočení je číslo (°)' });
}

function axisIssue(s: { axis?: unknown }, path: string, out: Out): void {
  if (!PART_AXES.includes(s.axis as never))
    out.push({ path: `${path}.axis`, message: `osa „${String(s.axis)}“ – x, y nebo z` });
}

function segmentsIssue(v: unknown, path: string, out: Out): void {
  const [lo, hi] = ROUND_SEGMENTS_RANGE;
  if (v !== undefined && !(Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi))
    out.push({ path: `${path}.segments`, message: `počet dílků ${String(v)} – celé číslo ${lo}…${hi}` });
}

/** Nepovinné vzorce tvaru. */
function formulaIssues(s: Readonly<Record<string, Formula | undefined>>, path: string, out: Out): void {
  for (const [k, v] of Object.entries(s))
    if (v !== undefined && !isFormula(v))
      out.push({ path: `${path}.${k}`, message: 'není vzorec ani číslo' });
}

function revolveIssues(s: Extract<PartShape, { kind: 'revolve' }>, path: string, out: Out): void {
  axisIssue(s, path, out);
  contourIssues(s.profile, `${path}.profile`, out);
  segmentsIssue(s.segments, path, out);
  formulaIssues({ offset: s.offset, angle: s.angle, start: s.start }, path, out);
  const k = s.scale;
  if (k !== undefined && !(Array.isArray(k) && k.length === 2 && k.every(isFormula)))
    out.push({ path: `${path}.scale`, message: 'měřítko kolmo na osu je [vzorec, vzorec]' });
  const e = s.edges;
  if (e === undefined) return;
  if (s.profile && !('points' in s.profile)) {
    out.push({ path: `${path}.edges`, message: 'vyznačené hrany jdou zadat jen u profilu z bodů' });
    return;
  }
  const n =
    s.profile && 'points' in s.profile && Array.isArray(s.profile.points) ? s.profile.points.length : 0;
  if (!Array.isArray(e) || e.some((i) => !(Number.isInteger(i) && i >= 0 && i < n)))
    out.push({
      path: `${path}.edges`,
      message: `vyznačené hrany jsou indexy bodů profilu 0…${Math.max(0, n - 1)}`,
    });
}

function tubeIssues(s: Extract<PartShape, { kind: 'tube' }>, path: string, out: Out): void {
  if (!isFormula(s.d)) out.push({ path: `${path}.d`, message: 'chybí průměr trubky d' });
  pathIssues(s, path, out);
  segmentsIssue(s.segments, path, out);
  formulaIssues({ wall: s.wall, bend: s.bend }, path, out);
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
  if (s.kind === 'pathProfile') pathProfileIssues(s, path, out);
  if (s.kind === 'revolve') revolveIssues(s, path, out);
  if (s.kind === 'tube') tubeIssues(s, path, out);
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
  const flat = s.kind !== 'pathProfile' && s.kind !== 'revolve' && s.kind !== 'tube';
  if (p.role === CUT_ROLE && (!flat || ('axis' in s && s.axis !== 'z')))
    out.push({ path: `${at}.kind`, message: 'výřez umí kvádr, válec a obrys s osou z' });
  return out;
}
