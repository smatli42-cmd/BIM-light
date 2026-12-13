// Návrh nastavení zobrazení 4 (etapa NZ1): model tabulky okna Nastavení zobrazení – sloupce a řádky se
// generují z katalogu jádra, okno nezná žádnou položku jménem.
import { Editor, createCoreRegistry, createEmptyProject, sequentialIds, DRAW_ITEMS } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { MEANINGS_GROUP, displayTable, filterRows } from './table-model.ts';

function project() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
  const view = () => Object.values(ed.model.views)[0]!;
  const style = (name: string) => Object.values(ed.model.display.styles).find((s) => s.name === name)!;
  const run = (name: string, params: unknown) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
  };
  return { ed, view, style, run };
}

describe('návrh nastavení zobrazení 4: tabulka okna Nastavení zobrazení', () => {
  it('návrh 4: významy čar mají sloupec tabulky projektu a všechny styly; klíče sloupců se nepletou se stylem „Projekt“', () => {
    const p = project();
    const t = displayTable(p.ed.model, p.view(), 'styles', MEANINGS_GROUP);
    expect(t.columns.map((c) => c.name)).toEqual([
      'Tabulka projektu',
      'Studie',
      'Projekt',
      'Elektro',
      'Nábytek',
    ]);
    expect(new Set(t.columns.map((c) => c.id)).size).toBe(t.columns.length);
    expect(new Set(t.columns.map((c) => c.name)).size).toBe(t.columns.length);
    expect(t.rows.map((r) => r.key)).toContain('above');
    expect(t.groups[0]).toBe(MEANINGS_GROUP);
  });

  it('návrh 4: každá položka katalogu je v právě jedné skupině tabulky (nová položka se objeví sama)', () => {
    const p = project();
    const t0 = displayTable(p.ed.model, p.view(), 'styles', MEANINGS_GROUP);
    const keys = t0.groups
      .filter((g) => g !== MEANINGS_GROUP)
      .flatMap((g) => displayTable(p.ed.model, p.view(), 'styles', g).rows.map((r) => `${g}|${r.key}`));
    // Domovská skupina právě jedna; navíc jen skupiny z `alsoIn` (povrchové šrafy i ve skupině Šrafy, H1c).
    const home = keys
      .filter((k) => DRAW_ITEMS.some((d) => `${d.group}|${d.key}` === k))
      .map((k) => k.split('|')[1]);
    expect([...home].sort()).toEqual(DRAW_ITEMS.map((d) => d.key).sort());
    const extra = keys.filter((k) => !DRAW_ITEMS.some((d) => `${d.group}|${d.key}` === k));
    const also = DRAW_ITEMS.flatMap((d) => (d.alsoIn ?? []).map((g) => `${g}|${d.key}`));
    expect(extra.sort()).toEqual(also.sort());
  });

  it('návrh 4: úprava ve stylu = tečka jen v jeho sloupci; sloupec Tento pohled ukáže účinnou hodnotu a místní úpravu', () => {
    const p = project();
    p.run('display.setItems', { styleId: p.style('Studie').id, items: { 'wall.above': { pen: 2 } } });
    const cells = (mode: 'styles' | 'view') => {
      const t = displayTable(p.ed.model, p.view(), mode, 'Stěny');
      const row = t.rows.find((r) => r.key === 'wall.above')!;
      return Object.fromEntries(t.columns.map((c, i) => [c.name, row.cells[i]!]));
    };
    expect(cells('styles')['Studie']).toMatchObject({ pen: 2, modified: true, stored: { pen: 2 } });
    expect(cells('styles')['Projekt']).toMatchObject({ pen: 5, modified: false });
    expect(cells('view')['Tento pohled']).toMatchObject({ pen: 2, modified: false });
    p.run('display.setItems', { viewId: p.view().id, items: { 'wall.above': { visible: false } } });
    expect(cells('view')['Tento pohled']).toMatchObject({ visible: false, pen: 2, modified: true });
  });

  it('návrh 4 / kontrola NZ1: sloupec Tento pohled umí i řez – čte a míří na místní úpravu řezu', () => {
    const p = project();
    p.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } });
    const section = () => Object.values(p.ed.model.sections)[0]!;
    p.run('display.setItems', { viewId: section().id, items: { 'section.levelLine': { visible: false } } });
    const group = DRAW_ITEMS.find((d) => d.key === 'section.levelLine')!.group;
    const t = displayTable(p.ed.model, section(), 'view', group);
    expect(t.columns[0]?.target).toMatchObject({ kind: 'view', viewId: section().id, plan: false });
    const cell = t.rows.find((r) => r.key === 'section.levelLine')!.cells[0]!;
    expect(cell).toMatchObject({ visible: false, modified: true });
  });

  it('návrh 4: filtr „jen upravené“ a hledání v názvu a popisu', () => {
    const p = project();
    p.run('display.setItems', { styleId: p.style('Studie').id, items: { 'wall.above': { pen: 2 } } });
    const rows = displayTable(p.ed.model, p.view(), 'styles', 'Stěny').rows;
    // Povrchovou šrafu líce má tovární styl Elektro vypnutou (navrh-povrchove-srafy 10) – je mezi upravenými.
    expect(filterRows(rows, '', true).map((r) => r.key)).toEqual(['wall.above', 'wall.surfacePattern']);
    expect(filterRows(rows, 'referenční', false).map((r) => r.key)).toEqual(['wall.refLine']);
    expect(filterRows(rows, '', false)).toHaveLength(rows.length);
  });
});
