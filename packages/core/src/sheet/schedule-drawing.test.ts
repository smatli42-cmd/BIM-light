// Výkresy V3 – výkaz a legenda na výkrese (STAV-vykresy V3 bod 9, základ 8): stejná tabulka jako okno výkazu,
// nakreslená v mm papíru; titulek = název výkazu. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { formatCell } from '../schedule/fields.ts';
import { scheduleTable } from '../schedule/table.ts';
import { composeSheet } from './compose.ts';
import { sheetScale } from './fields.ts';

const T = 'navrh-vykresove-listy';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const storeyId = h.editor.model.views[h.viewId]?.storeyId as string;
  const [sheetId] = run('sheet.place', { source: { kind: 'storey', id: storeyId } });
  const [scheduleId] = run('schedule.create', { source: 'wall-types', name: 'Legenda skladeb stěn' });
  return { ...h, run, sheetId: sheetId as string, scheduleId: scheduleId as string };
}

describe('výkresy V3 – výkaz na výkrese', () => {
  it(`${T} / V3 bod 9: legenda na výkrese má stejné buňky jako okno výkazu a titulek s jeho názvem`, () => {
    const h = setup();
    h.run('sheet.place', { sheetId: h.sheetId, source: { kind: 'schedule', id: h.scheduleId } });
    const m = h.editor.model;
    const placed = composeSheet(m, h.sheetId)?.drawings.find((d) => d.drawing.source.kind === 'schedule');
    const texts = (placed?.content?.primitives ?? []).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    const t = scheduleTable(m, h.scheduleId);
    const first = t?.columns[0];
    const cells = (t?.rows ?? []).flatMap((r) =>
      r.kind === 'item' ? [formatCell(first, r.cells[first?.key ?? ''])] : [],
    );
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells.filter(Boolean)) expect(texts).toContain(c);
    expect(placed?.scale).toBe(1);
    expect(placed?.title?.text).toContain('Legenda skladeb stěn');
    // Výkaz měřítko nemá: razítko dál ukazuje měřítko půdorysu, ne „dle výkresu“.
    const sheet = m.sheets[h.sheetId];
    expect(sheet && sheetScale(m, sheet)).toMatch(/^1:\d+$/);
  });

  it(`${T} / V3 bod 9: změna modelu změní tabulku na výkrese; smazaný výkaz = „chybí pohled“`, () => {
    const h = setup();
    h.run('sheet.place', { sheetId: h.sheetId, source: { kind: 'schedule', id: h.scheduleId } });
    const before = composeSheet(h.editor.model, h.sheetId)?.drawings.at(-1)?.rect.w ?? 0;
    h.run('schedule.update', { scheduleId: h.scheduleId, fields: ['mark'] });
    const after = composeSheet(h.editor.model, h.sheetId)?.drawings.at(-1)?.rect.w ?? 0;
    expect(after).toBeLessThan(before);
    h.run('schedule.delete', { scheduleId: h.scheduleId });
    const paper = composeSheet(h.editor.model, h.sheetId)?.paper.primitives ?? [];
    expect(paper.some((p) => p.kind === 'text' && p.text === 'chybí pohled')).toBe(true);
  });

  it(`${T} / kontrola V3: výkaz s jedním sloupcem má sloupec široký podle nejdelšího řádku`, () => {
    const h = setup();
    h.run('schedule.update', { scheduleId: h.scheduleId, fields: ['composition'] });
    h.run('sheet.place', { sheetId: h.sheetId, source: { kind: 'schedule', id: h.scheduleId } });
    const m = h.editor.model;
    const placed = composeSheet(m, h.sheetId)?.drawings.at(-1);
    const longest = Math.max(
      ...(scheduleTable(m, h.scheduleId)?.rows ?? []).map((r) => String(r.cells['composition'] ?? '').length),
    );
    expect(longest).toBeGreaterThan(10);
    // 0,62 × výška písma 2,5 mm na znak (text-width.ts) – sloupec nesmí být užší než nejdelší text.
    expect(placed?.rect.w ?? 0).toBeGreaterThanOrEqual(longest * 0.62 * 2.5);
  });
});
