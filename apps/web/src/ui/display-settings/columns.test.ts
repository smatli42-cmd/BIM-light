// Návrh nastavení zobrazení 4 a 9 (etapa NZ2): sloupce okna Nastavení zobrazení – tovární podrobnosti jen ke
// čtení, hlavička stylu (z čeho se styl skládá), „upraveno oproti stylu“ u pohledu, nabídka sloupce.
import { Editor, createCoreRegistry, createEmptyProject, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { columnActions } from './actions.ts';
import { displayTable } from './table-model.ts';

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

describe('návrh nastavení zobrazení 4: sloupce a hlavičky okna (NZ2)', () => {
  it('návrh 4: sloupce Podrobnosti = tovární hrubá / střední / jemná, jen ke čtení; styl je neovlivní', () => {
    const p = project();
    p.run('display.setItems', { styleId: p.style('Projekt').id, items: { 'beam.axis': { visible: true } } });
    const t = displayTable(p.ed.model, p.view(), 'details', 'Krov');
    expect(t.columns.map((c) => c.name)).toEqual(['hrubá', 'střední', 'jemná']);
    expect(t.columns.every((c) => !c.editable)).toBe(true);
    const axis = t.rows.find((r) => r.key === 'beam.axis')!;
    expect(axis.cells.map((c) => c.visible)).toEqual([false, false, true]);
    expect(axis.cells.every((c) => !c.modified)).toBe(true);
    expect(columnActions(t.columns[0]!)).toEqual([]);
  });

  it('návrh 9: hlavička stylu ukazuje předlohu podrobnosti, měřítko a kombinaci vrstev; nabídka má uložit jako nový styl', () => {
    const p = project();
    const t = displayTable(p.ed.model, p.view(), 'styles', 'Stěny');
    const studie = t.columns.find((c) => c.name === 'Studie')!;
    expect(studie.info[0]).toBe('předloha: hrubá');
    expect(studie.info[1]).toMatch(/^1:\d+$/);
    expect(studie.info[2]).toMatch(/^vrstvy: /);
    expect(columnActions(studie).map((a) => a.id)).toEqual(['save-as', 'reset']);
    const before = Object.keys(p.ed.model.display.styles).length;
    const save = columnActions(studie)[0]!;
    const s = { run: (n: string, x: unknown) => p.run(n, x) };
    save.run(s as never, 'Studie B');
    expect(Object.keys(p.ed.model.display.styles)).toHaveLength(before + 1);
  });

  it('návrh šablon a pohledů 3.3: sloupec Tento pohled ukáže „upraveno oproti stylu“ s počtem položek', () => {
    const p = project();
    const col = () => displayTable(p.ed.model, p.view(), 'view', 'Stěny').columns[0]!;
    expect(col().changes).toEqual({ items: 0, other: false, total: 0 });
    p.run('display.setItems', {
      viewId: p.view().id,
      items: { 'wall.above': { visible: false }, 'wall.refLine': { visible: true } },
    });
    p.run('view.setDetail', { viewId: p.view().id, detail: 'fine' });
    expect(col().changes).toEqual({ items: 2, other: true, total: 3 });
    expect(col().info).toContain(`sada ${p.style('Studie').name}`);
    expect(columnActions(col()).map((a) => a.id)).toEqual(['save-as', 'reset']);
  });

  it('zadání 2026-12-31 / styl z řezu 4: řez i pohled na fasádu mají v nabídce Uložit jako nový styl', () => {
    const p = project();
    const line = { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } };
    for (const kind of ['section', 'elevation']) p.run('section.create', { ...line, kind });
    for (const { id, name } of Object.values(p.ed.model.sections)) {
      p.run('display.setItems', { viewId: id, items: { 'section.levelLine': { visible: false } } });
      const col = () => displayTable(p.ed.model, p.ed.model.sections[id]!, 'view', 'Stěny').columns[0]!;
      const save = columnActions(col()).find((a) => a.id === 'save-as')!;
      save.run({ run: p.run } as never, `Styl ${name}`);
      expect(col().info).toContain(`sada Styl ${name}`);
      expect(col().changes).toEqual({ items: 0, other: false, total: 0 });
    }
  });

  it('návrh 4: buňka nese barvu, uloženou barvu a důvod barvy (patro 2 styl)', () => {
    const p = project();
    p.run('display.setItems', {
      styleId: p.style('Studie').id,
      items: { 'wall.above': { color: '#ff0000' } },
    });
    const t = displayTable(p.ed.model, p.view(), 'styles', 'Stěny');
    const i = t.columns.findIndex((c) => c.name === 'Studie');
    const cell = t.rows.find((r) => r.key === 'wall.above')!.cells[i]!;
    expect(cell).toMatchObject({ color: '#ff0000', modified: true, stored: { color: '#ff0000' } });
    expect(cell.why.color?.level).toBe(2);
  });
});
