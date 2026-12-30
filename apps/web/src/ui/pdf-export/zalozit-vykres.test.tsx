// Založit výkres z okna exportu (docs/akceptace-po-kontrolach-2026-12-30.md, A1). Údaje jsou vymyšlené.
import { sheetOverflow, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickedSheets } from '../../session/pdf-export.ts';
import { openSection } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';
import { view3d } from '../../view3d/state.ts';

installPanelDom();
const { PdfExportPanel } = await import('./PdfExportPanel.tsx');

const T = 'návrhy 12-30 / A1';

/** Projekt bez výkresu s obdélníkovým domem (mm) a okno exportu. */
function house(w: number, h: number) {
  const s = new Session();
  const wall = must(Object.values(s.model.wallTypes)[0]).id;
  const box = { a: { x: 0, y: 0 }, b: { x: w, y: h } };
  expect(s.run('wall.rectangle', { storeyId: s.storeyId, typeId: wall, ...box }).ok).toBe(true);
  expect(s.run('view.setScale', { viewId: s.view.id, scale: 100 }).ok).toBe(true);
  const p = contents(panel(() => <PdfExportPanel s={s} />));
  const sheets = () => Object.values(s.model.sheets);
  return { s, p, sheets };
}

describe(T, () => {
  it(`${T}: dům 10 × 8 m v 1:100 – list A3 na šířku s půdorysem, v exportu zaškrtnutý; jeden krok Zpět`, () => {
    const { s, p, sheets } = house(10_000, 8000);
    const before = s.model;
    p.show();
    expect(p.text('pdf-new-sheet')).toBe('Založit výkres s tímto půdorysem');
    p.click('pdf-new-sheet');
    const [sheet] = sheets();
    expect(sheets()).toHaveLength(1);
    expect(sheet?.format).toEqual({ key: 'A3', landscape: true });
    const view = s.model.views[sheet?.drawings[0]?.source.id ?? ''];
    expect(view).toMatchObject({ storeyId: s.storeyId, scale: 100, saved: true });
    expect(pickedSheets(s)).toEqual([sheet?.id]);
    const shown = p.show();
    expect(shown).toContain('pdf-run');
    expect(shown).not.toContain('pdf-new-sheet');
    expect(p.text('pdf-run')).toBe('Exportovat 1 výkres do PDF');
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${T}: dům 60 × 20 m v 1:100 – větší formát, kresba celá v rámečku`, () => {
    const { s, p, sheets } = house(60_000, 20_000);
    p.show();
    p.click('pdf-new-sheet');
    const [sheet] = sheets();
    expect(sheet?.format.key).toBe('A1');
    expect(sheetOverflow(s.model, sheet?.id as Id)).toEqual([]);
  });

  it(`${T}: otevřený řez a 3D – tlačítko to řekne a na výkres dá je`, () => {
    const { s, p, sheets } = house(10_000, 8000);
    const r = s.run('section.create', { start: { x: -1000, y: 4000 }, end: { x: 11_000, y: 4000 } });
    const sectionId = r.ok ? must(r.created[0]) : '';
    openSection(s, sectionId);
    p.show();
    expect(p.text('pdf-new-sheet')).toBe('Založit výkres s tímto řezem');
    p.click('pdf-new-sheet');
    expect(sheets()[0]?.drawings[0]?.source).toMatchObject({ kind: 'section', id: sectionId });
    s.undo();

    Object.assign(view3d(s), { open: true, focused: true });
    s.changed();
    p.show();
    expect(p.text('pdf-new-sheet')).toBe('Založit výkres s tímto 3D pohledem');
    p.click('pdf-new-sheet');
    expect(sheets()[0]?.drawings[0]?.source.kind).toBe('view3d');
  });

  it(`${T}: natočené 3D okno se uloží jako nový pohled, uložená kamera zůstane; jeden krok Zpět`, () => {
    const { s, p, sheets } = house(10_000, 8000);
    const saved = must(Object.values(s.model.views3d)[0]);
    const at = (x: number) => ({
      ...{ position: { x, y: -20_000, z: 9000 }, target: { x: 5000, y: 4000, z: 0 } },
      ...{ focalLength: 35, height: 12_000, aspect: 1.5, projection: 'perspective' as const },
    });
    const r = s.run('view3d.setCamera', { viewId: saved.id, ...at(20_000) });
    expect(r.ok ? '' : r.error.message).toBe('');
    const before = s.model;
    Object.assign(view3d(s), { open: true, focused: true, camera: () => at(-15_000) });
    p.show();
    p.click('pdf-new-sheet');
    const id = sheets()[0]?.drawings[0]?.source.id ?? '';
    expect(id).not.toBe(saved.id);
    expect(s.model.views3d[id]?.camera?.position.x).toBe(-15_000);
    expect(s.model.views3d[saved.id]).toEqual(before.views3d[saved.id]);
    s.undo();
    expect(s.model).toBe(before);
    // Nenatočené okno (jen jinak velké) žádný další pohled nezaloží.
    Object.assign(view3d(s), { camera: () => ({ ...at(20_000), aspect: 0.8 }) });
    p.show();
    p.click('pdf-new-sheet');
    expect(sheets()[0]?.drawings[0]?.source.id).toBe(saved.id);
  });
});
