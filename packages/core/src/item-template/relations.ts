// Vztahy a kontroly šablony (navrh-p2b-sablony 4.1, 5.2 bod 2): odvozené míry se seřadí podle závislostí,
// kruh mezi vztahy je chyba s výpisem kruhu. Výpočet nikdy nepadá – chyby vrací s cestou.
import {
  FormulaError,
  issueOf,
  type FormulaIssue,
  type FormulaNode,
  type FormulaValue,
} from './formula/ast.ts';
import { evaluateNode, namesIn } from './formula/evaluate.ts';
import { MAX_DERIVED } from './formula/limits.ts';
import { didYouMean, nameProblem } from './formula/names.ts';
import { parseFormula } from './formula/parser.ts';
import { resolveMeasures, type MeasureAdjust, type ParamDef } from './measures.ts';
import { optionIssues } from './options.ts';

/** Vztah = odvozená míra (jen čtení), např. `z_police = 150`. */
export interface DerivedDef {
  readonly key: string;
  readonly label?: string;
  readonly formula: string | number;
}

/** Kontrola: vzorec ano/ne a zpráva, když neplatí („Police musí být pod deskou.“). */
export interface CheckDef {
  readonly formula: string | number;
  readonly message: string;
}

interface Parsed {
  readonly key: string;
  readonly node: FormulaNode;
  readonly deps: readonly string[];
}

function parseDerived(params: readonly ParamDef[], derived: readonly DerivedDef[], issues: FormulaIssue[]) {
  const known = new Set([...params.map((p) => p.key), ...derived.map((d) => d.key)]);
  const ownKeys = new Set(derived.map((d) => d.key));
  const seen = new Set(params.map((p) => p.key));
  const parsed: Parsed[] = [];
  for (const d of derived) {
    const path = `derived.${d.key}`;
    const bad =
      nameProblem(d.key) ?? (seen.has(d.key) ? `jméno „${d.key}“ už má jiná míra nebo vztah` : undefined);
    seen.add(d.key);
    if (bad) {
      issues.push({ path, message: bad });
      continue;
    }
    const node = parseFormula(d.formula);
    if (node instanceof FormulaError) {
      issues.push(issueOf(path, node));
      continue;
    }
    const before = issues.length;
    for (const n of namesIn(node)) {
      if (known.has(n.name)) continue;
      const message = `neznámá míra „${n.name}“${didYouMean(n.name, known)}`;
      issues.push(issueOf(path, new FormulaError(message, n)));
    }
    issues.push(...optionIssues(path, node, params));
    if (issues.length > before) continue;
    const deps = namesIn(node)
      .map((n) => n.name)
      .filter((n) => ownKeys.has(n));
    parsed.push({ key: d.key, node, deps: [...new Set(deps)] });
  }
  return parsed;
}

/** Seřadí vztahy tak, aby každý šel po těch, na kterých závisí; kruh → chyba „a → b → a“. */
function sortParsed(parsed: readonly Parsed[], issues: FormulaIssue[]): Parsed[] {
  const byKey = new Map(parsed.map((p) => [p.key, p]));
  const state = new Map<string, 'open' | 'done' | 'bad'>();
  const order: Parsed[] = [];
  const stack: string[] = [];
  const visit = (p: Parsed): boolean => {
    if (state.get(p.key) === 'done') return true;
    if (state.get(p.key) === 'bad') return false;
    if (state.get(p.key) === 'open') {
      const cycle = [...stack.slice(stack.indexOf(p.key)), p.key];
      issues.push({ path: `derived.${p.key}`, message: `kruh mezi vztahy: ${cycle.join(' → ')}` });
      return false;
    }
    state.set(p.key, 'open');
    stack.push(p.key);
    const ok = p.deps.every((d) => {
      const dep = byKey.get(d);
      return !dep || visit(dep);
    });
    stack.pop();
    state.set(p.key, ok ? 'done' : 'bad');
    if (ok) order.push(p);
    return ok;
  };
  for (const p of parsed) if (!state.has(p.key)) visit(p);
  return order;
}

/** Pořadí výpočtu vztahů a chyby (jména, vzorce, neznámé míry, kruhy, limit počtu). */
export function orderDerived(
  params: readonly ParamDef[],
  derived: readonly DerivedDef[],
): { order: string[]; issues: FormulaIssue[] } {
  if (derived.length > MAX_DERIVED) {
    const message = `šablona má ${derived.length} vztahů, nejvýš ${MAX_DERIVED}`;
    return { order: [], issues: [{ path: 'derived', message }] };
  }
  const issues: FormulaIssue[] = [];
  const order = sortParsed(parseDerived(params, derived, issues), issues);
  return { order: order.map((p) => p.key), issues };
}

/** Výsledek výpočtu měr, vztahů a kontrol jedné sady hodnot. */
export interface RelationsResult {
  readonly values: ReadonlyMap<string, FormulaValue>;
  readonly issues: readonly FormulaIssue[];
  /** Nesplněné kontroly (index v `checks` a zpráva šablony). */
  readonly failed: readonly { readonly index: number; readonly message: string }[];
  readonly adjusted: readonly MeasureAdjust[];
}

function computeDerived(
  derived: readonly DerivedDef[],
  order: readonly string[],
  values: Map<string, FormulaValue>,
  issues: FormulaIssue[],
): void {
  const own = new Set(derived.map((d) => d.key));
  const formulas = new Map(derived.map((d) => [d.key, d.formula]));
  for (const key of order) {
    const path = `derived.${key}`;
    const node = parseFormula(formulas.get(key) ?? '') as FormulaNode;
    const broken = namesIn(node).find((n) => own.has(n.name) && !values.has(n.name));
    if (broken) {
      issues.push({ path, message: `nelze spočítat – závisí na chybném vztahu „${broken.name}“` });
      continue;
    }
    const v = evaluateNode(node, values);
    if (v instanceof FormulaError) issues.push(issueOf(path, v));
    else if (typeof v === 'string') issues.push({ path, message: `vztah dává text „${v}“, čekám číslo` });
    else values.set(key, v);
  }
}

function computeChecks(
  checks: readonly CheckDef[],
  params: readonly ParamDef[],
  values: ReadonlyMap<string, FormulaValue>,
  issues: FormulaIssue[],
): { index: number; message: string }[] {
  const failed: { index: number; message: string }[] = [];
  checks.forEach((c, index) => {
    const path = `checks[${index}].formula`;
    const node = parseFormula(c.formula);
    const wrong = node instanceof FormulaError ? [] : optionIssues(path, node, params);
    const v = node instanceof FormulaError ? node : evaluateNode(node, values);
    if (wrong.length) issues.push(...wrong);
    else if (v instanceof FormulaError) issues.push(issueOf(path, v));
    else if (typeof v === 'string' || v === 0) failed.push({ index, message: c.message });
  });
  return failed;
}

/** Spočítá míry (zadané nebo výchozí), vztahy v pořadí závislostí a kontroly. */
export function evaluateRelations(
  params: readonly ParamDef[],
  derived: readonly DerivedDef[],
  checks: readonly CheckDef[],
  input: Readonly<Record<string, unknown>> = {},
): RelationsResult {
  const measures = resolveMeasures(params, input);
  const ordered = orderDerived(params, derived);
  const issues = [...measures.issues, ...ordered.issues];
  const values = measures.values;
  computeDerived(derived, ordered.order, values, issues);
  const failed = computeChecks(checks, params, values, issues);
  return { values, issues, failed, adjusted: measures.adjusted };
}
