// Kontrola rozpracované šablony před zápisem (PS6): totéž, čím příkaz úpravu odmítne, ukáže editor u pole ještě
// před zápisem – chybný vzorec zůstane rozepsaný a šablona se nezmění (maketa stav A6).
import type { CustomTemplateDef, Formula } from '../custom-types.ts';
import { formatIssue, type FormulaIssue } from '../formula/ast.ts';
import type { TemplateProfiles } from '../shapes.ts';
import { evaluateDraft } from './draft-eval.ts';
import { formulaProblem, type FormulaProblem } from './formula-problem.ts';
import { formulasOf, parsePath, withFormula } from './paths.ts';

/** Chyba výpočtu s názvem dílu místo pořadí („Police – parts[2].dx: …“). */
function readable(d: CustomTemplateDef, i: FormulaIssue): string {
  const n = /^parts\[(\d+)\]/.exec(i.path)?.[1];
  const name = n === undefined ? undefined : d.parts[Number(n)]?.name;
  return name ? `${name} – ${formatIssue(i)}` : formatIssue(i);
}

/** Chyby definice: vzorce i skrytých dílů, výpočet a kontroly při výchozích mírách. */
export function draftErrors(d: CustomTemplateDef, profiles: TemplateProfiles = {}): string[] {
  const e = evaluateDraft(d, {}, profiles);
  if (e.issues.length) return e.issues.map((i) => readable(d, i));
  const hidden = formulasOf(d).flatMap((f) => {
    const at = parsePath(d, f.path);
    const p = at && formulaProblem(d, f.formula, at);
    return p ? [`${f.path}: ${p.message}`] : [];
  });
  return [...hidden, ...e.failed.map((f) => `Neplatí kontrola: ${f.message}`)];
}

/** Proč vzorec na cestě nejde zapsat; null = jde. */
export function pathProblem(
  d: CustomTemplateDef,
  path: string,
  formula: Formula,
  profiles: TemplateProfiles = {},
): FormulaProblem | null {
  const at = parsePath(d, path);
  if (!at) return { message: 'Tohle pole v šabloně není.', start: 0, end: 0 };
  const own = formulaProblem(d, formula, at);
  if (own) return own;
  const first = draftErrors(withFormula(d, at, formula), profiles)[0];
  // Cesta je pro AI; člověk vidí pole, u kterého zpráva stojí.
  const text = first?.replace(/(?:^[^–]* – )?(?:parts|derived|checks|seating)[\w[\].À-ž]*: /, '');
  return text
    ? { message: `${text.charAt(0).toUpperCase()}${text.slice(1)}`, start: 0, end: String(formula).length }
    : null;
}
