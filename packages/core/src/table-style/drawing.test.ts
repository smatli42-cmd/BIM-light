// Styly tabulek na výkrese, v náhledu a u legend (docs/STAV-styly-tabulek.md 7, 8). Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { composeSheet } from '../sheet/compose.ts';
import { modelFonts } from '../sheet/export-fonts.ts';
import { drawScheduleTable } from '../sheet/schedule-drawing.ts';
import { schedulePreview, tablePlaces } from '../sheet/schedule-preview.ts';
import { fixture } from '../testing/fixture.ts';

import { texts, lines, fills, must, project, T } from './testing.ts';

describe(`${T} 7: výkres`, () => {
  it(`${T} 7: název píše tabulka písmem stylu, vypnutý zmizí i z výkresu, přepsaný zůstane`, () => {
    const { f, id } = project();
    const [sheetId = '', drawingId = ''] = f.run('sheet.placeSchedule', { scheduleId: id });
    const titles = () =>
      composeSheet(f.model, sheetId)?.paper.primitives.filter((p) => p.source.role === 'drawingTitle') ?? [];
    expect(titles().map((p) => p.kind)).toEqual(['text', 'line']);
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-knizni' });
    expect(titles()).toMatchObject([{ kind: 'text', font: 'Times New Roman', italic: true, heightMm: 5 }]);
    f.run('schedule.setLook', { scheduleId: id, title: 'none' });
    expect(titles()).toEqual([]);
    f.run('sheet.setDrawingTitle', { sheetId, drawingId, title: 'Vlastní titulek' });
    expect(texts(titles()).map((t) => t.text)).toEqual(['Vlastní titulek']);
  });

  it(`${T} 7: titulek skrytý stylem jde na výkrese zapnout a zase vypnout`, () => {
    const { f, id } = project();
    const [sheetId = '', drawingId = ''] = f.run('sheet.placeSchedule', { scheduleId: id });
    f.run('schedule.setLook', { scheduleId: id, title: 'none' });
    const count = () =>
      composeSheet(f.model, sheetId)?.paper.primitives.filter((p) => p.source.role === 'drawingTitle').length;
    expect(count()).toBe(0);
    f.run('sheet.setDrawingTitle', { sheetId, drawingId, showTitle: true });
    expect(count()).toBeGreaterThan(0);
    f.run('sheet.setDrawingTitle', { sheetId, drawingId, showTitle: false });
    expect(count()).toBe(0);
    f.run('schedule.resetLook', { scheduleId: id });
    f.run('sheet.setDrawingTitle', { sheetId, drawingId, showTitle: true });
    expect(f.model.sheets[sheetId]?.drawings[0]).not.toHaveProperty('showTitle');
  });

  it(`${T} 7: náhled kreslí totéž co výkres a zná místa sloupců; písmo stylu jde do PDF`, () => {
    const { f, id, draw } = project();
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-jen-linky' });
    const p = schedulePreview(f.model, id);
    expect(p?.drawing.primitives.slice(-draw().length)).toEqual(draw());
    expect(p?.places?.columns.map((c) => c.key)).toEqual(['number', 'name', 'area']);
    expect(p?.places?.columns[2]?.decimals).toBe(2);
    expect(p?.title?.y).toBeGreaterThanOrEqual(0);
    expect(modelFonts(f.model)).toContain('Segoe UI');
  });
  it(`${T} 7: rozdělená tabulka má na každém pásu záhlaví, podklady i čáry stylu`, () => {
    const { f, id } = project();
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-tmave-zahlavi' });
    const d = drawScheduleTable(f.model, id, { columnHeight: 30 })?.primitives ?? [];
    const heads = texts(d).filter((t) => t.text === 'Číslo');
    expect(heads.length).toBeGreaterThan(1);
    expect(fills(d).filter((x) => x.color === '#26323f')).toHaveLength(heads.length);
  });
});

describe(`${T} 8: legendy a karty`, () => {
  it(`${T} 8: karty berou ze stylu písmo a čáry, vypnutá čára se nekreslí`, () => {
    const { f, id, draw } = project();
    f.run('schedule.update', { scheduleId: id, form: 'cards' });
    f.run('schedule.setLook', {
      scheduleId: id,
      parts: { row: { font: 'Arial', size: 3 } },
      linePreset: 'outline',
    });
    expect(texts(draw()).every((t) => t.font === 'Arial')).toBe(true);
    expect(new Set(lines(draw()).map((l) => l.stroke.pen))).toEqual(new Set([5]));
    expect(tablePlaces(f.model, id)).toBeNull();
  });

  it(`${T} 8: legenda situace má písmo řádků a obrys ze stylu`, () => {
    const m = buildSample(must(findSample('situace-vykresy')), sequentialIds());
    const legend = must(Object.values(m.schedules).find((s) => s.source === 'site-legend'));
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const look = { parts: { row: { font: 'Calibri', color: '#333333' } }, lines: { outer: { pen: null } } };
    const r = editor.execute('schedule.setLook', { scheduleId: legend.id, ...look });
    expect(r.ok).toBe(true);
    const ps = must(drawScheduleTable(editor.model, legend.id)).primitives;
    expect(texts(ps).every((t) => t.font === 'Calibri' && t.color === '#333333')).toBe(true);
    expect(lines(ps).filter((l) => l.source.role === 'scheduleGrid')).toEqual([]);
  });
});

describe(`${T} 7: SVG a PDF`, () => {
  const text = { kind: 'text', at: vec(5, 5), text: 'Ab', heightMm: 3, angle: 0, color: '#ffffff' } as const;
  const svg = (p: object) =>
    drawingToSvg(
      { scale: 1, primitives: [{ ...text, source: { role: 'x' }, ...p }] },
      { pens: fixture().model.display.penTable, box: { min: vec(0, 0), max: vec(20, 10) }, widthPx: 400 },
    ).svg;
  it(`${T} 7: text na podkladu je bez bílé lemovky, prostrkání a písmo se přenesou`, () => {
    expect(svg({})).toContain('paint-order');
    expect(svg({ plain: true, spacingMm: 0.5, font: 'Calibri' })).not.toContain('paint-order');
    expect(svg({ spacingMm: 0.5, font: 'Calibri' })).toMatch(/font-family="Calibri[^>]*letter-spacing="\d/);
  });
});
