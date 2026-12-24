// Kontrola tvaru dílu bez čísel (navrh-p2b-sablony 4.2, 6.1; PS2 kvádr a zaoblený kvádr, PS3 válec,
// vytažený obrys, profil po dráze; navrh-3d-tvary T2 rotace a trubka, T3 přechod – validate-loft.ts). Výřez umí válec a obrys jen s osou z (kruh a obrys v ploše hostitele).
import type { FormulaIssue } from './formula/ast.ts';
import { ROUND_SEGMENTS_RANGE } from '../mesh/index.ts';
import { CYLINDER_SIDES_RANGE } from './shapes.ts';
import {
  CUT_ROLE,
  PART_AXES,
  MESH_SHAPE_KINDS,
  PART_SHAPE_KINDS,
  isEdgeMark,
  type Formula,
  type PartDef,
  type PartShape,
} from './custom-types.ts';
import { cushionIssues } from './validate-cushion.ts';
import { contourIssues, EDGE_HELP, isFormula, LOFT_SEGMENTS_RANGE, loftIssues } from './validate-loft.ts';
import { sweepIssues } from './validate-sweep.ts';
import { trimIssues } from './validate-trim.ts';

export { isFormula };

type Out = FormulaIssue[];

/** Body dráhy (profil po dráze, trubka). */
function pathIssues(s: { readonly path?: unknown }, path: string, out: Out, least = 2): void {
  const pts: readonly Partial<Record<'x' | 'y' | 'z', unknown>>[] = Array.isArray(s.path) ? s.path : [];
  if (pts.length < least)
    out.push({ path: `${path}.path`, message: 'dráha potřebuje aspoň 2 body { x, y, z }' });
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

function segmentsIssue(
  v: unknown,
  path: string,
  out: Out,
  [lo, hi]: readonly [number, number] = ROUND_SEGMENTS_RANGE,
): void {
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
  const index = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n;
  const mark = (q: unknown) =>
    index(q) ||
    (!!q && typeof q === 'object' && 'at' in q && index(q.at) && 'edge' in q && isEdgeMark(q.edge));
  if (!Array.isArray(e) || !e.every(mark))
    out.push({
      path: `${path}.edges`,
      message:
        `vyznačené hrany jsou indexy bodů profilu 0…${Math.max(0, n - 1)}, nebo { at: index, edge } – ` +
        EDGE_HELP,
    });
}

function tubeIssues(s: Extract<PartShape, { kind: 'tube' }>, path: string, out: Out): void {
  if (!isFormula(s.d)) out.push({ path: `${path}.d`, message: 'chybí průměr trubky d' });
  pathIssues(s, path, out);
  segmentsIssue(s.segments, path, out);
  formulaIssues({ wall: s.wall, bend: s.bend }, path, out);
}

function kindIssues(p: PartDef, s: PartShape, path: string, out: Out): void {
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
  if (s.kind === 'sweep') {
    pathIssues(s, path, out);
    segmentsIssue(s.segments, path, out, LOFT_SEGMENTS_RANGE);
    sweepIssues(s, path, out);
  }
  if (s.kind === 'trim') {
    if (s.path !== undefined) pathIssues(s, path, out, 0);
    trimIssues(p, s, path, out);
  }
  if (s.kind === 'loft') {
    axisIssue(s, path, out);
    segmentsIssue(s.segments, path, out, LOFT_SEGMENTS_RANGE);
    loftIssues(s, path, out);
  }
}

/** Chyby tvaru dílu s cestou `parts[i].shape…`. */
export function shapeIssues(p: PartDef, path: string, roles: readonly string[]): FormulaIssue[] {
  const out: Out = [];
  const s = p.shape;
  const at = `${path}.shape`;
  if (!s || !PART_SHAPE_KINDS.includes(s.kind)) {
    out.push({ path: `${at}.kind`, message: `tvar „${String(s?.kind)}“ – ${PART_SHAPE_KINDS.join(', ')}` });
    return out;
  }
  kindIssues(p, s, at, out);
  if (s.kind === 'cushion') {
    axisIssue(s, at, out);
    cushionIssues(s, at, roles, out);
  }
  const flat = s.kind !== 'pathProfile' && !MESH_SHAPE_KINDS.includes(s.kind);
  if (p.role === CUT_ROLE && (!flat || ('axis' in s && s.axis !== 'z')))
    out.push({ path: `${at}.kind`, message: 'výřez umí kvádr, válec a obrys s osou z' });
  return out;
}
