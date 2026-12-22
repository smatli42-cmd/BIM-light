// Výpočet rozpracované šablony (PS6, stav A5): šablona bez dílů nebo jen s výřezem je v editoru v pořádku –
// míry, vztahy a kontroly se spočítají, jen kus z ní zatím vložit nejde. Hotovou šablonu počítá evaluateTemplate.
import type { CustomTemplateDef } from '../custom-types.ts';
import { evaluateTemplate, NO_VISIBLE, type TemplateEvaluation } from '../evaluate-template.ts';
import { evaluateRelations } from '../relations.ts';
import type { TemplateProfiles } from '../shapes.ts';
import { definitionIssues, NO_PARTS } from '../validate.ts';

/** Jako evaluateTemplate, ale chybějící (viditelný) díl není chyba. */
export function evaluateDraft(
  d: CustomTemplateDef,
  input: Readonly<Record<string, unknown>> = {},
  profiles: TemplateProfiles = {},
): TemplateEvaluation {
  if (d.parts.length) {
    const e = evaluateTemplate(d, input, profiles);
    return { ...e, issues: e.issues.filter((i) => i.message !== NO_VISIBLE) };
  }
  const issues = definitionIssues(d).filter((i) => i.message !== NO_PARTS);
  const none = { solids: [], envelope: { w: 0, d: 0, h: 0 } };
  if (issues.length) return { values: {}, adjusted: [], issues, failed: [], ...none };
  const r = evaluateRelations(d.params, d.derived ?? [], d.checks ?? [], input);
  return {
    values: Object.fromEntries(r.values),
    adjusted: r.adjusted,
    issues: r.issues,
    failed: r.failed,
    ...none,
  };
}

/** Má šablona díl s tělesem (jde z ní vložit kus)? */
export const hasBody = (d: CustomTemplateDef, profiles: TemplateProfiles = {}): boolean =>
  d.parts.length > 0 && evaluateTemplate(d, {}, profiles).solids.some((s) => !s.cut);
