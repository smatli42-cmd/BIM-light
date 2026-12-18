// Míry šablony (navrh-p2b-sablony 4.1): pojmenované parametry s rozsahem, česká jména, přichycení na krok.
// Hodnota mimo rozsah se ořízne a nahlásí (4.4) – nic se tiše nemění.
import type { FormulaIssue, FormulaValue } from './formula/ast.ts';
import { MAX_PARAMS } from './formula/limits.ts';
import { didYouMean, nameProblem } from './formula/names.ts';

export type MeasureUnit = 'mm' | 'ks' | '°' | 'ano/ne';
export const MEASURE_UNITS: readonly MeasureUnit[] = ['mm', 'ks', '°', 'ano/ne'];

/** Míra šablony (ParamDef z návrhu 4.1). */
export interface ParamDef {
  readonly key: string;
  readonly label: string;
  readonly unit: MeasureUnit;
  readonly default: number | string;
  readonly min?: number;
  readonly max?: number;
  /** Volby (text) – pak `default` je jedna z nich a min / max / step se nepoužijí. */
  readonly options?: readonly string[];
  /** Přichycení na násobky kroku (obdoba NEAREST ze SketchUpu), např. 10 mm. */
  readonly step?: number;
}

/** Hodnota míry upravená na rozsah / krok (pro findings: kus, míra, stará → nová). */
export interface MeasureAdjust {
  readonly key: string;
  readonly from: number;
  readonly to: number;
}

/** [pole, zpráva] */
type Problem = readonly [string, string];

function optionProblems(p: ParamDef, opts: readonly string[]): Problem[] {
  if (opts.length === 0 || opts.some((o) => typeof o !== 'string' || !o)) {
    return [['options', 'volby musí být neprázdné texty']];
  }
  if (typeof p.default !== 'string' || !opts.includes(p.default))
    return [['default', `„${p.default}“ není mezi volbami`]];
  return [];
}

function numberProblems(p: ParamDef): Problem[] {
  const out: Problem[] = [];
  const d = p.default;
  if (typeof d !== 'number' || !Number.isFinite(d)) return [['default', 'výchozí hodnota musí být číslo']];
  if (p.min !== undefined && p.max !== undefined && p.min > p.max) {
    out.push(['min', `dolní mez ${p.min} je větší než horní ${p.max}`]);
  }
  if ((p.min !== undefined && d < p.min) || (p.max !== undefined && d > p.max)) {
    out.push(['default', `výchozí ${d} je mimo rozsah ${p.min ?? '…'}–${p.max ?? '…'}`]);
  }
  if (p.step !== undefined && !(p.step > 0)) out.push(['step', 'krok musí být kladné číslo']);
  if (p.unit === 'ano/ne' && d !== 0 && d !== 1) out.push(['default', 'míra ano/ne má výchozí 0 nebo 1']);
  if (p.unit === 'ks' && !Number.isInteger(d)) out.push(['default', 'počet kusů musí být celé číslo']);
  return out;
}

/** Chyby definice měr s cestou (`params[1].key: …`). */
export function validateParams(params: readonly ParamDef[]): FormulaIssue[] {
  if (params.length > MAX_PARAMS) {
    return [{ path: 'params', message: `šablona má ${params.length} měr, nejvýš ${MAX_PARAMS}` }];
  }
  const issues: FormulaIssue[] = [];
  const seen = new Set<string>();
  params.forEach((p, i) => {
    const at = ([field, message]: Problem) => issues.push({ path: `params[${i}].${field}`, message });
    const bad = nameProblem(p.key);
    if (bad) at(['key', bad]);
    else if (seen.has(p.key)) at(['key', `míra „${p.key}“ je v šabloně dvakrát`]);
    seen.add(p.key);
    if (!p.label?.trim()) at(['label', 'chybí popis míry']);
    if (!MEASURE_UNITS.includes(p.unit)) at(['unit', `neznámá jednotka „${p.unit}“ (mm, ks, °, ano/ne)`]);
    (p.options ? optionProblems(p, p.options) : numberProblems(p)).forEach(at);
  });
  return issues;
}

function optionValue(
  p: ParamDef,
  opts: readonly string[],
  raw: unknown,
  issues: FormulaIssue[],
): FormulaValue {
  if (typeof raw === 'string' && opts.includes(raw)) return raw;
  const hint = typeof raw === 'string' ? didYouMean(raw, opts) : '';
  const message = `neplatná volba „${String(raw)}“${hint} (volby: ${opts.join(', ')})`;
  issues.push({ path: `values.${p.key}`, message });
  return p.default;
}

function numberValue(p: ParamDef, raw: unknown, issues: FormulaIssue[], adj: MeasureAdjust[]): number {
  const given = typeof raw === 'boolean' ? (raw ? 1 : 0) : raw;
  if (typeof given !== 'number' || !Number.isFinite(given)) {
    issues.push({ path: `values.${p.key}`, message: `hodnota „${String(raw)}“ není číslo` });
    return p.default as number;
  }
  const from = given;
  let v = given;
  if (p.unit === 'ano/ne') v = v !== 0 ? 1 : 0;
  if (p.step) v = Number((Math.round(v / p.step) * p.step).toFixed(9)); // bez 0.30000000000000004
  if (p.unit === 'ks') v = Math.round(v);
  if (p.min !== undefined && v < p.min) v = p.min;
  if (p.max !== undefined && v > p.max) v = p.max;
  if (v !== from) adj.push({ key: p.key, from, to: v });
  return v;
}

/** Hodnoty měr: zadané (kus / typ), jinak výchozí; upravené na rozsah a krok s hlášením. */
export function resolveMeasures(
  params: readonly ParamDef[],
  input: Readonly<Record<string, unknown>> = {},
): { values: Map<string, FormulaValue>; issues: FormulaIssue[]; adjusted: MeasureAdjust[] } {
  const values = new Map<string, FormulaValue>();
  const issues: FormulaIssue[] = [];
  const adjusted: MeasureAdjust[] = [];
  for (const p of params) {
    const raw = input[p.key];
    if (raw === undefined) values.set(p.key, p.default);
    else if (p.options) values.set(p.key, optionValue(p, p.options, raw, issues));
    else values.set(p.key, numberValue(p, raw, issues, adjusted));
  }
  const known = params.map((p) => p.key);
  for (const key of Object.keys(input)) {
    if (!known.includes(key)) {
      issues.push({ path: `values.${key}`, message: `neznámá míra „${key}“${didYouMean(key, known)}` });
    }
  }
  return { values, issues, adjusted };
}
