// Výpočet vlastní šablony pro zadané míry (navrh-p2b-sablony 6.2 `itemTemplate.evaluate`, PS2): tvar
// definice, míry, vztahy, kontroly a díly na čísla s obálkou. Nic neukládá; chyby s cestou.
import type { FormulaIssue, FormulaValue } from './formula/ast.ts';
import type { MeasureAdjust } from './measures.ts';
import { evaluateRelations } from './relations.ts';
import { envelopeOf, evaluateParts, type PartSolid } from './parts.ts';
import type { TemplateProfiles } from './shapes.ts';
import type { CustomTemplateDef } from './custom-types.ts';
import { seatingNote, seatingValues, type SeatingValues } from './seating.ts';
import { definitionIssues } from './validate.ts';

export interface TemplateEvaluation {
  /** Hodnoty měr a vztahů. */
  readonly values: Readonly<Record<string, FormulaValue>>;
  /** Míry upravené na rozsah / krok (stará → nová). */
  readonly adjusted: readonly MeasureAdjust[];
  /** Chyby s cestou (definice, vzorce, rozměry). */
  readonly issues: readonly FormulaIssue[];
  /** Nesplněné kontroly šablony. */
  readonly failed: readonly { readonly index: number; readonly message: string }[];
  readonly solids: readonly PartSolid[];
  /** Upozornění, která kusu nebrání (odečítaný díl se ničeho nedotýká, chybí knihovna). */
  readonly notes?: readonly string[];
  /** Hodnoty vzorců osazení do desky (výška nad deskou, okraj). */
  readonly seating?: SeatingValues;
  /** Obálka těles (šířka × hloubka × výška). */
  readonly envelope: { readonly w: number; readonly d: number; readonly h: number };
}

/** Všechny díly skryté nebo výřez: kus by neměl těleso. */
export const NO_VISIBLE = 'žádný díl se nezobrazí (všechny skryté, výřez nebo odečítané)';

const EMPTY = { w: 0, d: 0, h: 0 };

/** Spočítá šablonu pro míry `input` (chybějící = výchozí); `profiles` = profily projektu (PS3). */
export function evaluateTemplate(
  d: CustomTemplateDef,
  input: Readonly<Record<string, unknown>> = {},
  profiles: TemplateProfiles = {},
): TemplateEvaluation {
  const head = definitionIssues(d);
  if (head.length) return { values: {}, adjusted: [], issues: head, failed: [], solids: [], envelope: EMPTY };
  const rel = evaluateRelations(d.params, d.derived ?? [], d.checks ?? [], input);
  const parts = evaluateParts(d.parts, rel.values, profiles);
  const seat = d.seating && seatingValues(d.seating, rel.values);
  const issues = [...rel.issues, ...parts.issues, ...(seat?.issues ?? [])];
  const note = seatingNote(d);
  const notes = [...(parts.notes ?? []), ...(note ? [note] : [])];
  if (!issues.length && !parts.solids.some((s) => !s.cut))
    issues.push({ path: 'parts', message: NO_VISIBLE });
  return {
    values: Object.fromEntries(rel.values),
    adjusted: rel.adjusted,
    issues,
    failed: rel.failed,
    solids: parts.solids,
    ...(notes.length && { notes }),
    ...(seat && { seating: seat.values }),
    envelope: envelopeOf(parts.solids),
  };
}

/** První problém výpočtu česky (chyba vzorce nebo nesplněná kontrola); null = v pořádku. */
export function evaluationProblem(name: string, e: TemplateEvaluation): string | null {
  // Nesplněná kontrola šablony říká příčinu srozumitelně; chyba tvaru je často jen její následek.
  const cause = e.failed[0];
  if (cause) return `${name}: ${cause.message}`;
  const issue = e.issues[0];
  if (issue) return `${name}: ${issue.path}: ${issue.message}${issue.at ? ` (znak ${issue.at})` : ''}`;
  return null;
}
