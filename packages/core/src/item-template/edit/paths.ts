// Cesty ke vzorcům šablony (navrh-p2b-sablony 6.1 `setFormula`, PS6): `parts.n.dx` (id dílu) nebo `parts[1].dx`,
// `parts.n.when`, `parts.n.repeat.count`, `parts.n.shape.r`, `derived.z_police`, `checks[0].formula`,
// `seating.above`. Stejné cesty
// vrací výpočet v chybách (`parts[2].dx: …`), takže AI i editor adresují vzorec týmž textem.
import { CUSHION_FIELDS, cushionFormula, withCushionFormula, type CushionField } from './cushion-paths.ts';
import type { CustomTemplateDef, Formula, PartDef } from '../custom-types.ts';
import { SEATING_FIELDS, type SeatingField } from '../seating.ts';

/** Pole dílu, která jsou vzorec. */
export const PART_FIELDS = ['x', 'y', 'z', 'dx', 'dy', 'dz', 'when'] as const;
export type PartField = (typeof PART_FIELDS)[number];
const REPEAT_FIELDS = ['count', 'dx', 'dy', 'dz'] as const;
type RepeatField = (typeof REPEAT_FIELDS)[number];

export type FormulaPath =
  | { readonly at: 'part'; readonly index: number; readonly field: PartField }
  | { readonly at: 'repeat'; readonly index: number; readonly field: RepeatField }
  | { readonly at: 'radius'; readonly index: number }
  | { readonly at: 'cushion'; readonly index: number; readonly field: CushionField }
  | { readonly at: 'derived'; readonly index: number }
  | { readonly at: 'check'; readonly index: number }
  | { readonly at: 'seating'; readonly field: SeatingField };

const has = <T extends string>(list: readonly T[], v: string): v is T => list.includes(v as T);

function partPath(d: CustomTemplateDef, who: string, rest: string): FormulaPath | null {
  const index = /^\d+$/.test(who) ? Number(who) : d.parts.findIndex((p) => p.id === who);
  if (!d.parts[index]) return null;
  if (has(PART_FIELDS, rest)) return { at: 'part', index, field: rest };
  const kind = d.parts[index]?.shape.kind;
  // Zaoblení má jen kvádr; u jiného tvaru by cesta tvar dílu přepsala.
  if (rest === 'shape.r' && (kind === 'box' || kind === 'roundedBox')) return { at: 'radius', index };
  const soft = rest.startsWith('shape.') ? rest.slice(6) : '';
  if (kind === 'cushion' && has(CUSHION_FIELDS, soft)) return { at: 'cushion', index, field: soft };
  const field = rest.startsWith('repeat.') ? rest.slice(7) : '';
  return has(REPEAT_FIELDS, field) ? { at: 'repeat', index, field } : null;
}

/** Rozklad cesty; null = taková cesta v šabloně není. */
export function parsePath(d: CustomTemplateDef, path: string): FormulaPath | null {
  const byIndex = /^parts\[(\d+)\]\.(.+)$/.exec(path);
  if (byIndex) return partPath(d, byIndex[1] ?? '', byIndex[2] ?? '');
  const byId = /^parts\.([^.]+)\.(.+)$/.exec(path);
  if (byId) {
    const index = d.parts.findIndex((p) => p.id === byId[1]);
    return index < 0 ? null : partPath(d, String(index), byId[2] ?? '');
  }
  const check = /^checks\[(\d+)\](?:\.formula)?$/.exec(path);
  if (check) return d.checks?.[Number(check[1])] ? { at: 'check', index: Number(check[1]) } : null;
  const seat = path.startsWith('seating.') ? path.slice(8) : '';
  if (has(SEATING_FIELDS, seat)) return d.seating ? { at: 'seating', field: seat } : null;
  if (!path.startsWith('derived.')) return null;
  const index = (d.derived ?? []).findIndex((x) => x.key === path.slice(8));
  return index < 0 ? null : { at: 'derived', index };
}

/** Vzorec na cestě; undefined = pole není vyplněné. */
export function formulaAt(d: CustomTemplateDef, p: FormulaPath): Formula | undefined {
  if (p.at === 'derived') return d.derived?.[p.index]?.formula;
  if (p.at === 'check') return d.checks?.[p.index]?.formula;
  if (p.at === 'seating') return d.seating?.[p.field];
  const part = d.parts[p.index];
  if (p.at === 'part') return part?.[p.field];
  if (p.at === 'repeat') return part?.repeat?.[p.field];
  if (p.at === 'cushion') return cushionFormula(part?.shape, p.field);
  return part?.shape.kind === 'roundedBox' ? part.shape.r : undefined;
}

/** Objekt s hodnotou na klíči; null klíč zruší. */
const put = <T extends object>(o: T, key: string, f: Formula | null): T =>
  Object.fromEntries([
    ...Object.entries(o).filter(([k]) => f !== null || k !== key),
    ...(f === null ? [] : [[key, f]]),
  ]) as T;

/** Díl s novým vzorcem; null pole zruší (podmínka, krok opakování). */
function withPartFormula(part: PartDef, p: FormulaPath, f: Formula | null): PartDef {
  if (p.at === 'radius') return { ...part, shape: { kind: 'roundedBox', r: f ?? '0' } };
  if (p.at === 'cushion') return { ...part, shape: withCushionFormula(part.shape, p.field, f) };
  if (p.at === 'repeat') {
    if (f === null && p.field === 'count') {
      const { repeat: _gone, ...rest } = part;
      return rest;
    }
    return { ...part, repeat: put({ count: '2', ...part.repeat }, p.field, f) };
  }
  if (p.at !== 'part') return part;
  return put(part, p.field, f);
}

/** Definice s novým vzorcem na cestě (jen datová výměna, kontrolu dělá příkaz). */
export function withFormula(d: CustomTemplateDef, p: FormulaPath, f: Formula | null): CustomTemplateDef {
  if (p.at === 'derived')
    return {
      ...d,
      derived: (d.derived ?? []).map((x, i) => (i === p.index ? { ...x, formula: f ?? '0' } : x)),
    };
  if (p.at === 'check')
    return {
      ...d,
      checks: (d.checks ?? []).map((x, i) => (i === p.index ? { ...x, formula: f ?? '1' } : x)),
    };
  if (p.at === 'seating') return d.seating ? { ...d, seating: put(d.seating, p.field, f) } : d;
  return { ...d, parts: d.parts.map((x, i) => (i === p.index ? withPartFormula(x, p, f) : x)) };
}

/** Vzorec šablony s cestou (podle id dílu). */
export interface FormulaEntry {
  readonly path: string;
  readonly formula: Formula;
  /** Díl, kterému vzorec patří. */
  readonly partId?: string;
}

const partEntries = (p: PartDef): FormulaEntry[] => {
  const at = `parts.${p.id}`;
  const own = PART_FIELDS.map((k) => [k, p[k]] as const);
  const repeat = REPEAT_FIELDS.map((k) => [`repeat.${k}`, p.repeat?.[k]] as const);
  const radius = [['shape.r', p.shape.kind === 'roundedBox' ? p.shape.r : undefined] as const];
  const soft = CUSHION_FIELDS.map((k) => [`shape.${k}`, cushionFormula(p.shape, k)] as const);
  return [...own, ...repeat, ...radius, ...soft].flatMap(([k, formula]) =>
    formula === undefined ? [] : [{ path: `${at}.${k}`, formula, partId: p.id }],
  );
};

/** Všechny pojmenované vzorce šablony (díly, vztahy, kontroly, osazení); body obrysu a dráhy řeší `mapFormulas`. */
export const formulasOf = (d: CustomTemplateDef): FormulaEntry[] => [
  ...d.parts.flatMap(partEntries),
  ...(d.derived ?? []).map((x) => ({ path: `derived.${x.key}`, formula: x.formula })),
  ...(d.checks ?? []).map((x, i) => ({ path: `checks[${i}].formula`, formula: x.formula })),
  ...SEATING_FIELDS.flatMap((k) => {
    const formula = d.seating?.[k];
    return formula === undefined ? [] : [{ path: `seating.${k}`, formula }];
  }),
];
