// Zkouška rozsahů (flex, navrh-p2b-sablony PS3; obdoba „Flex the family“ v Revitu): šablona se přepočítá
// v mezích měr – každá míra zvlášť na min / výchozí / max (ano/ne 0 a 1, volby každá), pak vše na min a vše
// na max. Hlásí, kde výpočet selže: chyba vzorce, nekladný rozměr, nesplněná kontrola, díl pod podlahou.
import type { CustomTemplateDef } from './custom-types.ts';
import { evaluateTemplate, type TemplateEvaluation } from './evaluate-template.ts';
import type { ParamDef } from './measures.ts';
import type { TemplateProfiles } from './shapes.ts';

export interface FlexCase {
  /** Popis případu („výška = 300 (min)“, „vše na min“). */
  readonly label: string;
  readonly params: Readonly<Record<string, number | string>>;
  /** Co selhalo (prázdné = v pořádku). */
  readonly problems: readonly string[];
}

export interface FlexResult {
  readonly ok: boolean;
  /** Počet zkoušených případů. */
  readonly tried: number;
  /** Jen případy, které selhaly. */
  readonly failed: readonly FlexCase[];
}

/** Hodnoty míry ke zkoušce s popiskem. */
function valuesOf(p: ParamDef): [number | string, string][] {
  if (p.options) return p.options.map((o) => [o, `„${o}“`]);
  if (p.unit === 'ano/ne')
    return [
      [0, 'ne'],
      [1, 'ano'],
    ];
  const out: [number | string, string][] = [[p.default, 'výchozí']];
  if (p.min !== undefined && p.min !== p.default) out.unshift([p.min, 'min']);
  if (p.max !== undefined && p.max !== p.default) out.push([p.max, 'max']);
  return out;
}

/** Mez míry pro zkoušku „vše na min / max“. */
export const extreme = (p: ParamDef, side: 'min' | 'max'): number | string =>
  p.options ? p.default : p.unit === 'ano/ne' ? (side === 'min' ? 0 : 1) : (p[side] ?? p.default);

/** Problémy jednoho výpočtu česky. */
function problemsOf(e: TemplateEvaluation, standing: boolean): string[] {
  const out = e.issues.map((i) => `${i.path}: ${i.message}${i.at ? ` (znak ${i.at})` : ''}`);
  out.push(...e.failed.map((f) => `checks[${f.index}]: ${f.message}`));
  if (standing)
    for (const s of e.solids)
      if (!s.cut && s.z < -0.5) out.push(`díl ${s.part} je pod podlahou (z = ${Math.round(s.z)})`);
  return out;
}

/** Volně stojící šablona (první uložení free) nesmí mít díl pod podlahou. */
const isStanding = (d: CustomTemplateDef): boolean => (d.mounts?.[0] ?? 'free') === 'free';

/** Problémy výpočtu šablony `d` česky; prázdné = případ prošel (i pro tabulku zkoušky v editoru, PS6). */
export const caseProblems = (d: CustomTemplateDef, e: TemplateEvaluation): string[] =>
  problemsOf(e, isStanding(d));

/** Případy zkoušky: každá míra zvlášť (ostatní výchozí), pak vše na min a vše na max. */
export function flexCases(
  params: readonly ParamDef[],
): { label: string; params: Record<string, number | string> }[] {
  const out = params.flatMap((p) =>
    valuesOf(p).map(([v, tag]) => ({ label: `${p.key} = ${v} (${tag})`, params: { [p.key]: v } })),
  );
  for (const side of ['min', 'max'] as const)
    out.push({
      label: `vše na ${side}`,
      params: Object.fromEntries(params.map((p) => [p.key, extreme(p, side)])),
    });
  return out;
}

/** Zkouška rozsahů šablony. */
export function flexTemplate(d: CustomTemplateDef, profiles: TemplateProfiles = {}): FlexResult {
  const params = d.params ?? [];
  const cases = flexCases(params);
  // Výchozí hodnota každé míry je tentýž případ – složitý tvar se spočítá jednou.
  const known = new Map<string, string[]>();
  const problems = (own: FlexCase['params']): string[] => {
    const key = JSON.stringify(params.map((p) => own[p.key] ?? p.default));
    const found = known.get(key) ?? caseProblems(d, evaluateTemplate(d, own, profiles));
    known.set(key, found);
    return found;
  };
  const failed = cases
    .map((c) => ({ ...c, problems: problems(c.params) }))
    .filter((c) => c.problems.length > 0);
  return { ok: failed.length === 0, tried: cases.length, failed };
}

/** Hlášky ze zkoušky pro findings příkazu (nejvýš `limit` případů). */
export function flexNotes(r: FlexResult, limit = 3): string[] {
  const shown = r.failed.slice(0, limit).map((c) => `Zkouška rozsahů: ${c.label} – ${c.problems[0]}`);
  const more = r.failed.length - shown.length;
  return more > 0 ? [...shown, `Zkouška rozsahů: další ${more} případů selhává (itemTemplate.flex)`] : shown;
}
