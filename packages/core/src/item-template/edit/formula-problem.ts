// Chyba právě psaného vzorce (PS6, maketa stav A6): rozbor, neznámá jména s návrhem opravy, volby. Hlásí i vzorce
// dílů, které se při výchozích mírách nekreslí (výpočet je přeskočí). Editor ji ukáže u pole, příkaz jí odmítne zápis.
import type { CustomTemplateDef, Formula } from '../custom-types.ts';
import { FormulaError, type FormulaValue } from '../formula/ast.ts';
import { evaluateNode, namesIn } from '../formula/evaluate.ts';
import { REPEAT_NAMES, similarName } from '../formula/names.ts';
import { parseFormula } from '../formula/parser.ts';
import { optionIssues } from '../options.ts';
import type { FormulaPath } from './paths.ts';

export interface FormulaProblem {
  /** „Neznámá míra „šířkaa“. Myslel jste „šířka“?“ */
  readonly message: string;
  /** Úsek vzorce s chybou (od 0). */
  readonly start: number;
  readonly end: number;
  /** Celý opravený vzorec a jméno, na které se opravuje. */
  readonly fix?: { readonly name: string; readonly formula: string };
}

const sentence = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** Jména, která vzorec na cestě smí použít: míry, vztahy, v opakovaném dílu i `i` a `n`. */
export function namesFor(d: CustomTemplateDef, at?: FormulaPath): string[] {
  const own = at?.at === 'derived' ? d.derived?.[at.index]?.key : undefined;
  const part =
    at && ['part', 'repeat', 'radius', 'cushion'].includes(at.at) && 'index' in at
      ? d.parts[at.index]
      : undefined;
  return [
    ...d.params.map((p) => p.key),
    ...(d.derived ?? []).map((x) => x.key).filter((k) => k !== own),
    ...(part?.repeat ? REPEAT_NAMES : []),
  ];
}

function unknownName(
  formula: string,
  known: readonly string[],
  n: { name: string; start: number; end: number },
) {
  const name = similarName(
    n.name,
    known.filter((k) => !REPEAT_NAMES.includes(k)),
  );
  const hint = name ? `. Myslel jste „${name}“?` : '.';
  return {
    message: `Neznámá míra „${n.name}“${hint}`,
    start: n.start,
    end: n.end,
    ...(name && { fix: { name, formula: formula.slice(0, n.start) + name + formula.slice(n.end) } }),
  };
}

/** Problém vzorce bez výpočtu dílu; null = v pořádku. */
export function formulaProblem(d: CustomTemplateDef, f: Formula, at?: FormulaPath): FormulaProblem | null {
  const text = String(f);
  if (!text.trim()) return { message: 'Vzorec je prázdný.', start: 0, end: 0 };
  const node = parseFormula(f);
  if (node instanceof FormulaError)
    return { message: `${sentence(node.message)}.`, start: node.span.start, end: node.span.end };
  const known = namesFor(d, at);
  const bad = namesIn(node).find((n) => !known.includes(n.name));
  if (bad) return unknownName(text, known, bad);
  const option = optionIssues('', node, d.params)[0];
  return option
    ? { message: `${sentence(option.message)}.`, start: (option.at ?? 1) - 1, end: text.length }
    : null;
}

/** Hodnota vzorce pro spočtené míry (`= 380`); null = nejde spočítat. První kopie dílu (i = 0). */
export function formulaValue(
  f: Formula,
  values: Readonly<Record<string, FormulaValue>>,
  copies = 1,
): FormulaValue | null {
  const node = parseFormula(f);
  if (node instanceof FormulaError) return null;
  const v = evaluateNode(
    node,
    new Map<string, FormulaValue>([...Object.entries(values), ['i', 0], ['n', copies]]),
  );
  return v instanceof FormulaError ? null : v;
}
