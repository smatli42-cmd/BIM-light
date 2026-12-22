// Osazení do nábytku v jazyku vlastních šablon (základ 19): povolené volby, výška nad deskou a okraj jako vzorce.
// Kontrola zápisu, výpočet pro míry kusu, převod na `SeatingSpec` (item/seating) a upozornění pravidla „předmět
// s výřezem v desce má mít osazení“.
import type { ItemParams } from '../item/types.ts';
import { bodyRange } from '../item/seating/layers.ts';
import { bowlRings } from '../item/seating/opening.ts';
import { SEATING_KINDS, type SeatingSpec } from '../item/seating/types.ts';
import { CUT_ROLE, type CustomTemplateDef, type Formula, type TemplateSeating } from './custom-types.ts';
import { FormulaError, issueOf, type FormulaIssue, type FormulaValue } from './formula/ast.ts';
import { evaluateNumber, type FormulaScope } from './formula/evaluate.ts';
import type { PartSolid } from './parts.ts';
import { evaluateRelations } from './relations.ts';

/** Vzorce osazení: výška nad deskou, její největší hodnota a výška okraje. */
export const SEATING_FIELDS = ['above', 'maxAbove', 'rim'] as const;
export type SeatingField = (typeof SEATING_FIELDS)[number];

/** Chyby zápisu osazení (volby). */
export function seatingIssues(d: CustomTemplateDef): FormulaIssue[] {
  const s = d.seating;
  if (s === undefined) return [];
  const kinds: readonly unknown[] = Array.isArray(s?.kinds) ? s.kinds : [];
  if (!kinds.length)
    return [{ path: 'seating.kinds', message: `aspoň jedno osazení (${SEATING_KINDS.join(', ')})` }];
  const out: FormulaIssue[] = kinds.flatMap((k, i) =>
    (SEATING_KINDS as readonly unknown[]).includes(k)
      ? []
      : [
          {
            path: `seating.kinds[${i}]`,
            message: `neznámé osazení „${String(k)}“ (${SEATING_KINDS.join(', ')})`,
          },
        ],
  );
  if (new Set(kinds).size !== kinds.length)
    out.push({ path: 'seating.kinds', message: 'osazení se opakuje' });
  return out;
}

export type SeatingValues = Partial<Record<SeatingField, number>>;

/** Hodnoty vzorců osazení pro spočtené míry a chyby s cestou. */
export function seatingValues(
  s: TemplateSeating,
  scope: FormulaScope,
): { values: SeatingValues; issues: FormulaIssue[] } {
  const values: SeatingValues = {};
  const issues: FormulaIssue[] = [];
  for (const k of SEATING_FIELDS) {
    const f: Formula | undefined = s[k];
    if (f === undefined) continue;
    const v = evaluateNumber(f, scope);
    if (v instanceof FormulaError) issues.push(issueOf(`seating.${k}`, v));
    else if (v < 0) issues.push({ path: `seating.${k}`, message: `záporná hodnota (${v})` });
    else values[k] = v;
  }
  return { values, issues };
}

/** Osazení šablony pro výpočet kusu. */
export function seatingSpec(d: CustomTemplateDef): SeatingSpec | undefined {
  const s = d.seating;
  if (!s) return undefined;
  const at = (k: SeatingField) => (p: ItemParams) => {
    const { values } = evaluateRelations(d.params, d.derived ?? [], [], p);
    return seatingValues(s, new Map<string, FormulaValue>(values)).values[k] ?? 0;
  };
  return {
    kinds: s.kinds,
    ...(s.above !== undefined && { above: at('above') }),
    ...(s.maxAbove !== undefined && { maxAbove: at('maxAbove') }),
    ...(s.rim !== undefined && { rim: at('rim') }),
  };
}

/**
 * Pravidlo uživatele 2026-12-22: předmět, který v desce dělá výřez, má mít volbu Osazení. Elektro přístroje zatím ne
 * (čekají na vlastní zadání).
 */
export function seatingNote(d: CustomTemplateDef): string | null {
  const onTop = d.mounts?.includes('faceTop');
  if (d.seating && !onTop)
    return 'Osazení (seating) platí jen na desce – šablona nemá uložení „faceTop“, takže se nepoužije.';
  if (d.seating || d.function === 'electrical' || !onTop) return null;
  if (!d.parts.some((p) => p.role === CUT_ROLE)) return null;
  return (
    'Předmět dělá výřez v desce, ale nemá osazení – doplň seating { kinds: ["top" | "recessed" | "under"], ' +
    'above } (na desku / zapuštěné / pod desku), ať jde u typu zvolit.'
  );
}

/** Osazení pod desku u předmětu bez prohlubně: otvor by vyšel podle obrysu (vnitřek mísy není). */
export function underNote(d: CustomTemplateDef, solids: readonly PartSolid[], rim?: number): string | null {
  if (!d.seating?.kinds.includes('under')) return null;
  const boxes = solids.filter((s) => !s.cut);
  if (!boxes.length || bowlRings(boxes, rim ?? bodyRange(boxes).hi).length) return null;
  return 'Osazení pod desku: předmět nemá u okraje prohlubeň – otvor v desce bude podle obrysu předmětu.';
}
