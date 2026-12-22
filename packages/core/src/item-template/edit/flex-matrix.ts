// Zkouška rozsahů jako tabulka (PS6, maketa A4): řádek = míra, sloupce nejmenší / výchozí / největší a řádek „Vše
// naráz“; nálezy s vysvětlením a návrhem meze, která projde. Stejný výsledek dostane AI dotazem
// itemTemplate.flexMatrix. Počítá se jako flexTemplate, jen se stejný případ nezkouší dvakrát.
import type { CustomTemplateDef } from '../custom-types.ts';
import type { ParamDef } from '../measures.ts';
import type { TemplateProfiles } from '../shapes.ts';
import { caseProblems, extreme } from '../flex.ts';
import { evaluateDraft } from './draft-eval.ts';
import { checkGap, type CheckGap } from './check-gap.ts';

export type FlexSide = 'min' | 'default' | 'max';
export type FlexParams = Readonly<Record<string, number | string>>;

export interface FlexCell {
  readonly side: FlexSide;
  readonly value: number | string;
  readonly ok: boolean;
  readonly params: FlexParams;
}

export interface FlexRow {
  /** Míra; null = „Vše naráz“. */
  readonly key: string | null;
  readonly label: string;
  /** Chybějící sloupec (ano/ne nemá třetí hodnotu) = null. */
  readonly cells: readonly (FlexCell | null)[];
}

export interface FlexFinding {
  readonly key: string | null;
  readonly side: FlexSide;
  /** „Výška 300 (nejmenší)“ */
  readonly title: string;
  readonly message: string;
  readonly params: FlexParams;
  readonly checkIndex?: number;
  readonly gap?: CheckGap;
  /** Mez míry, se kterou zkouška projde („Nejmenší výška 310“). */
  readonly fix?: {
    readonly key: string;
    readonly field: 'min' | 'max';
    readonly value: number;
    readonly label: string;
  };
}

export interface FlexMatrix {
  readonly tried: number;
  readonly rows: readonly FlexRow[];
  readonly findings: readonly FlexFinding[];
}

const SIDE_NAME: Readonly<Record<FlexSide, string>> = {
  min: 'nejmenší',
  default: 'výchozí',
  max: 'největší',
};

/** Hodnoty míry ve sloupcích tabulky. */
function columns(p: ParamDef): (number | string | null)[] {
  if (p.options) {
    const other = p.options.filter((o) => o !== p.default);
    return [other[0] ?? null, p.default, other[1] ?? null];
  }
  if (p.unit === 'ano/ne') return p.default === 1 ? [0, 1, null] : [null, 0, 1];
  return [p.min ?? null, p.default, p.max ?? null];
}

const shown = (p: ParamDef, v: number | string) =>
  p.unit === 'ano/ne' ? (v === 1 ? 'ano' : 'ne') : String(v);

interface Ctx {
  readonly d: CustomTemplateDef;
  readonly profiles: TemplateProfiles;
  readonly seen: Map<string, { ok: boolean }>;
  readonly findings: FlexFinding[];
}

const passes = (c: Ctx, params: FlexParams) =>
  caseProblems(c.d, evaluateDraft(c.d, params, c.profiles)).length === 0;

/** Nejbližší mez od `bad` k výchozí hodnotě, která projde (po kroku míry, jinak po 10 mm). */
function fixOf(c: Ctx, p: ParamDef, side: FlexSide): FlexFinding['fix'] {
  if (side === 'default' || p.options || typeof p.default !== 'number' || p.unit === 'ano/ne')
    return undefined;
  const bad = p[side];
  if (bad === undefined || !passes(c, {})) return undefined;
  const step = p.step ?? (p.unit === 'mm' && Math.abs(p.default - bad) >= 10 ? 10 : 1);
  const dir = side === 'min' ? 1 : -1;
  for (let v = bad + dir * step, n = 0; dir * (p.default - v) > 0 && n < 400; v += dir * step, n++) {
    const value = Math.round(v * 1000) / 1000;
    if (passes(c, { [p.key]: value }))
      return {
        key: p.key,
        field: side,
        value,
        label: `${side === 'min' ? 'Nejmenší' : 'Největší'} ${p.label.toLowerCase()} ${value}`,
      };
  }
  return {
    key: p.key,
    field: side,
    value: p.default,
    label: `${side === 'min' ? 'Nejmenší' : 'Největší'} ${p.label.toLowerCase()} ${p.default}`,
  };
}

function explain(d: CustomTemplateDef, params: FlexParams, profiles: TemplateProfiles) {
  const e = evaluateDraft(d, params, profiles);
  const failed = e.failed[0];
  const check = failed && d.checks?.[failed.index];
  if (e.issues.length || !failed || !check) {
    const first = caseProblems(d, e)[0] ?? '';
    return { message: first.replace(/^[a-zA-Z[\].0-9]+: /, (at) => partOf(d, at)) };
  }
  const gap = checkGap(check, e.values, e.solids);
  const text = `Neplatí kontrola „${check.message.replace(/\.$/, '')}“.`;
  const left = gap && ` Mezi díly ${gap.low.name} a ${gap.high.name} zbývá ${Math.round(gap.actual)} mm.`;
  return { message: `${text}${left ?? ''}`, checkIndex: failed.index, ...(gap && { gap }) };
}

/** `parts[2].dx: ` → `Police: ` (cesta pro člověka jménem dílu). */
function partOf(d: CustomTemplateDef, at: string): string {
  const i = /^parts\[(\d+)\]/.exec(at)?.[1];
  const name = i === undefined ? undefined : d.parts[Number(i)]?.name;
  return name ? `${name}: ` : at;
}

function cell(
  c: Ctx,
  p: ParamDef | null,
  side: FlexSide,
  value: number | string,
  params: FlexParams,
): FlexCell {
  // Výchozí hodnota míry = týž případ jako výchozí hodnoty všech měr.
  const id = side === 'default' ? '' : JSON.stringify(params);
  const old = c.seen.get(id);
  const ok = old ? old.ok : passes(c, side === 'default' ? {} : params);
  c.seen.set(id, { ok });
  if (!ok && !old) {
    const fix = p ? fixOf(c, p, side) : undefined;
    const title = !p
      ? `Všechny míry ${side === 'min' ? 'nejmenší' : 'největší'}`
      : side === 'default'
        ? 'Výchozí míry'
        : p.options || p.unit === 'ano/ne'
          ? `${p.label}: ${shown(p, value)}`
          : `${p.label} ${value} (${SIDE_NAME[side]})`;
    c.findings.push({
      key: p?.key ?? null,
      side,
      title,
      params,
      ...explain(c.d, params, c.profiles),
      ...(fix && { fix }),
    });
  }
  return { side, value: p ? shown(p, value) : value, ok, params };
}

const SIDES: readonly FlexSide[] = ['min', 'default', 'max'];

/** Tabulka zkoušky rozsahů s nálezy. */
export function flexMatrix(d: CustomTemplateDef, profiles: TemplateProfiles = {}): FlexMatrix {
  const c: Ctx = { d, profiles, seen: new Map(), findings: [] };
  const rows: FlexRow[] = d.params.map((p) => ({
    key: p.key,
    label: p.label,
    cells: columns(p).map((v, i) => {
      const side = SIDES[i] ?? 'default';
      return v === null || (side !== 'default' && v === p.default)
        ? null
        : cell(c, p, side, v, { [p.key]: v });
    }),
  }));
  const all = (side: 'min' | 'max') => Object.fromEntries(d.params.map((p) => [p.key, extreme(p, side)]));
  if (d.params.length)
    rows.push({
      key: null,
      label: 'Vše naráz',
      cells: [cell(c, null, 'min', 'nejm.', all('min')), null, cell(c, null, 'max', 'nejv.', all('max'))],
    });
  return { tried: c.seen.size, rows, findings: c.findings };
}
