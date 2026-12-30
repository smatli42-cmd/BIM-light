// Zákon výkazů (schválné chyby 30. 12. 2026): dům otočený nebo zrcadlený má stejná množství a stejný počet řádků.
// Spáry obkladů se neporovnávají: jejich směr drží osy půdorysu (docs/revize/2026-12-29-nemennost.md).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { DEFAULT_FILTER, SCHEDULE_SOURCES } from './types.ts';

const T = 'základ 8 / otočený dům má stejné výkazy';
const WAYS: [string, Record<string, unknown>][] = [
  ['otočení o 37°', { rotate: { center: vec(1000, 2000), angleDeg: 37 } }],
  ['zrcadlení', { mirror: { a: vec(3000, 0), b: vec(3000, 1000) } }],
];
const SAMPLES = [
  ...['nabytek', 'strop-strecha', 'zaklady-odskoky', 'vikyr-strecha', 'schodiste-z3', 'podhledy-urovne'],
  ...['odvodneni'],
];

/** Všechno z modelu ve tvaru výběru. */
function everything(m: Model): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  return sel;
}

/** Počty řádků a součty všech výkazů. */
function totals(m: Model): Record<string, number> {
  const out: Record<string, number> = {};
  for (const source of SCHEDULE_SOURCES.filter((s) => s !== 'tiles')) {
    const { fields } = SCHEDULE_SOURCE_DEFS[source];
    const rows = computeSchedule(m, {
      ...{ id: 'z', name: 'Zákony', source, groupBy: [], itemize: true, sortBy: null, minOpeningArea: 0 },
      ...{ fields: fields.map((f) => f.key), filter: DEFAULT_FILTER },
    }).rows.filter((r) => r.kind === 'item');
    out[`${source}: řádků`] = rows.length;
    for (const f of fields.filter((x) => x.sum))
      out[`${source}: ${f.key}`] = rows.reduce((s, r) => s + (Number(r.cells[f.key]) || 0), 0);
  }
  return out;
}

describe.each(SAMPLES)(`${T}: ukázka %s`, (key) => {
  const m = buildSample(findSample(key)!, sequentialIds());
  const was = totals(m);

  it.each(WAYS)(`${T}: %s`, (_name, params) => {
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    expect(e.execute('selection.transform', { ...everything(m), ...params })).toMatchObject({ ok: true });
    const now = totals(e.model);
    const differ = Object.keys({ ...was, ...now }).filter((k) => {
      const [a, b] = [was[k] ?? 0, now[k] ?? 0];
      return Math.abs(a - b) > (k.endsWith('řádků') ? 0 : 0.02 + 0.001 * Math.abs(a));
    });
    expect(differ.map((k) => `${k}: ${was[k]} → ${now[k]}`)).toEqual([]);
  });
});
