// Celistvost – stavba modelu: všechny části existují, klíč = id, žádné id dvakrát, žádná nečísla.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { PART_NAMES, RECORD_PARTS, SINGLE_PARTS } from './names.ts';
import { who, type Owner, type Report } from './report.ts';
import type { IntegrityIssue } from './types.ts';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Chybějící části modelu (porušení) a model, ve kterém jsou nahrazené prázdnými – ostatní kontroly nespadnou. */
export function withAllParts(model: Model): { model: Model; issues: IntegrityIssue[] } {
  const raw = model as unknown as Record<string, unknown>;
  const issues: IntegrityIssue[] = [];
  const patch: Record<string, unknown> = {};
  const missing = (part: string, empty: unknown) => {
    patch[part] = empty;
    issues.push({
      kind: 'missing-part',
      severity: 'error',
      part,
      id: '',
      field: '',
      target: null,
      message: `V modelu chybí část „${part}“ (nebo má poškozený tvar)`,
    });
  };
  for (const part of RECORD_PARTS) if (!isRecord(raw[part])) missing(part, {});
  if (!isRecord(raw['project'])) missing('project', { id: '', name: '' });
  if (!isRecord(raw['joinPriorities'])) missing('joinPriorities', { levels: [], categoryLevels: {} });
  if (!isRecord(raw['elevationsAround'])) missing('elevationsAround', { margin: 0, removed: [] });
  const display = isRecord(raw['display']) ? raw['display'] : null;
  const displayParts = ['layers', 'layerCombinations', 'rules', 'overrideCombinations', 'styles', 'hatches'];
  if (!display || displayParts.some((p) => !isRecord(display[p]))) {
    const empty = Object.fromEntries(displayParts.map((p) => [p, isRecord(display?.[p]) ? display[p] : {}]));
    missing('display', { ...display, ...empty });
  }
  return { model: issues.length ? ({ ...raw, ...patch } as unknown as Model) : model, issues };
}

/** Klíč záznamu se musí rovnat jeho id; stejné id nesmí být ve dvou částech modelu. */
export function checkIds(r: Report): void {
  const seen = new Map<Id, string>();
  for (const part of RECORD_PARTS) {
    for (const [key, rec] of Object.entries(r.model[part] as Record<Id, { id?: unknown }>)) {
      const o: Owner = { part, id: key, label: PART_NAMES[part][0] };
      if (rec?.id !== key)
        r.add('id-mismatch', o, 'id', `${who(o)}: klíč záznamu se liší od jeho id (${String(rec?.id)})`);
      const other = seen.get(key);
      if (other)
        r.add('duplicate-id', o, 'id', `${who(o)}: stejné id má i záznam v části „${other}“`, {
          part: other,
          id: key,
        });
      else seen.set(key, part);
    }
  }
}

/** Všechna id záznamů v modelu (pro zbytkové odkazy v pohledech). */
export function allIds(m: Model): Set<Id> {
  const out = new Set<Id>();
  for (const part of RECORD_PARTS) for (const id of Object.keys(m[part])) out.add(id);
  return out;
}

const MAX_NUMBER_ISSUES = 20;

/** Čísla, která nejsou konečná (NaN, ±nekonečno): v souboru by se uložila jako null (revize 02-2). */
export function checkNumbers(r: Report): void {
  let found = 0;
  const walk = (v: unknown, o: Owner, path: string): void => {
    if (found >= MAX_NUMBER_ISSUES) return;
    if (typeof v === 'number') {
      if (Number.isFinite(v)) return;
      found++;
      r.add('not-a-number', o, path, `${who(o)}: pole ${path} není číslo (${String(v)})`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, o, `${path}[${i}]`));
    else if (isRecord(v)) for (const [k, x] of Object.entries(v)) walk(x, o, path ? `${path}.${k}` : k);
  };
  for (const part of RECORD_PARTS)
    for (const [id, rec] of Object.entries(r.model[part]))
      walk(rec, { part, id, label: PART_NAMES[part][0] }, '');
  for (const part of SINGLE_PARTS) walk(r.model[part], { part, id: '', label: `Část „${part}“` }, '');
}
