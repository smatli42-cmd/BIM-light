// Výkresy V3 – 2D kresba na výkrese (STAV-vykresy V3 bod 8): text a čáry s vlastníkem výkres se kreslí
// na papíře v mm (měřítko 1) a mizí s výkresem. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from './compose.ts';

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
  return { ...h, run, sheetId: sheetId as string };
}

describe('výkresy V3 – kresba na výkrese', () => {
  it(`${T} / V3 bod 8: text na výkrese (draft.create › sheetId) je na papíře v zadaném bodě, fit zmenší`, () => {
    const h = setup();
    const shape = { kind: 'text', at: { x: 40, y: 250 }, text: 'Poznámka k výkresu', height: 3.5, fit: 20 };
    const [id] = h.run('draft.create', { sheetId: h.sheetId, shape });
    const paper = composeSheet(h.editor.model, h.sheetId)?.paper.primitives ?? [];
    const t = paper.find((p) => p.kind === 'text' && p.text === 'Poznámka k výkresu');
    expect(t?.kind === 'text' && t.at.x).toBe(40);
    expect(t?.kind === 'text' && t.heightMm).toBeLessThan(3.5);
    expect(t?.source.elementId).toBe(id);
  });

  it(`${T} / V3 bod 8: smazání výkresu smaže i jeho kresbu (jeden krok Zpět vrátí obojí)`, () => {
    const h = setup();
    const [id] = h.run('draft.create', {
      sheetId: h.sheetId,
      shape: { kind: 'line', a: { x: 30, y: 30 }, b: { x: 90, y: 30 } },
    });
    // Kresba jiného výkresu a půdorysu zůstane.
    const [other] = h.run('sheet.create', { name: 'Druhý' });
    const line = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 50, y: 0 } };
    const storeyId = Object.keys(h.editor.model.storeys)[0];
    const kept = [{ sheetId: other }, { storeyId }].map(
      (o) => h.run('draft.create', { ...o, shape: line })[0]!,
    );
    h.run('sheet.delete', { sheetId: h.sheetId });
    expect(h.editor.model.drafts[id as string]).toBeUndefined();
    for (const k of kept) expect(h.editor.model.drafts[k]).toBeDefined();
    h.editor.undo();
    expect(h.editor.model.drafts[id as string]).toBeDefined();
  });
});
