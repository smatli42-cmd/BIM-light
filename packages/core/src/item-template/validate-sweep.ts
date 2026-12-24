// Kontrola přechodu po dráze bez čísel (STAV-tvary-3d P): obrysy, směr nahoru, přepínače a zaoblené konce.
import { isEdgeMark } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { UP_DIRECTIONS, type SweepSection, type SweepShape } from './sweep-types.ts';
import { contourIssues, EDGE_HELP, isFormula } from './validate-loft.ts';

type Out = FormulaIssue[];

/** Nejvíc obrysů na jedné dráze. */
export const MAX_SWEEP_SECTIONS = 16;

function sectionIssues(s: Partial<SweepSection>, one: boolean, path: string, out: Out): void {
  if (s?.at === undefined ? !one : !isFormula(s.at))
    out.push({ path: `${path}.at`, message: 'chybí místo obrysu at (pořadí bodu dráhy od 0, i 1.5)' });
  contourIssues(s?.contour, `${path}.contour`, out);
  const d: unknown = s?.shift;
  if (d !== undefined && !(Array.isArray(d) && d.length === 2 && d.every(isFormula)))
    out.push({ path: `${path}.shift`, message: 'posun obrysu je [vzorec, vzorec]' });
  if (s?.turn !== undefined && !isFormula(s.turn))
    out.push({ path: `${path}.turn`, message: 'není vzorec ani číslo (°)' });
  if (s?.edge !== undefined && !isEdgeMark(s.edge)) out.push({ path: `${path}.edge`, message: EDGE_HELP });
  for (const k of ['slope', 'fillet'] as const)
    if (s && k in s)
      out.push({
        path: `${path}.${k}`,
        message: `${k} umí jen přechod po ose (loft) – tady vlož další obrys`,
      });
}

export function sweepIssues(s: SweepShape, path: string, out: Out): void {
  const all: readonly Partial<SweepSection>[] = Array.isArray(s.sections) ? s.sections : [];
  if (all.length < 1 || all.length > MAX_SWEEP_SECTIONS)
    out.push({
      path: `${path}.sections`,
      message: `obrysů { at, contour } je ${all.length} – potřeba 1 až ${MAX_SWEEP_SECTIONS}`,
    });
  all.forEach((q, i) => sectionIssues(q, all.length === 1, `${path}.sections[${i}]`, out));
  for (const k of ['curve', 'smooth'] as const)
    if (s[k] !== undefined && typeof s[k] !== 'boolean')
      out.push({ path: `${path}.${k}`, message: 'je true / false' });
  for (const k of ['bend', 'startFillet', 'endFillet'] as const)
    if (s[k] !== undefined && !isFormula(s[k]))
      out.push({ path: `${path}.${k}`, message: 'není vzorec ani číslo' });
  if (s.curve && s.bend !== undefined)
    out.push({ path: `${path}.bend`, message: 'křivka (curve) je plynulá sama – vynech curve, nebo bend' });
  if (s.up !== undefined && !UP_DIRECTIONS.includes(s.up))
    out.push({ path: `${path}.up`, message: `směr nahoru „${String(s.up)}“ – ${UP_DIRECTIONS.join(', ')}` });
}
