// Výpis s obrázky na výkrese a v PDF (pokyn uživatele 2026-12-26, akceptační list 3, 4, 5): tabulka i karty, lomení do
// sloupců a na další listy, nic se neořízne. Ukázka vypis-oken, vymyšlená data.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { palette } from '../pdf/colors.ts';
import { Content } from '../pdf/content.ts';
import { paintDrawing, type PaintTarget } from '../pdf/paint.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';
import { composeSheet } from './compose.ts';
import { envelope } from './envelope.ts';
import { breakRows } from './schedule-cells.ts';
import { drawScheduleTable } from './schedule-drawing.ts';
import { schedulePicture } from './schedule-picture.ts';
import { sheetBlockRect } from './title-block.ts';

const T = 'vypis-oken';
const m = buildSample(findSample('vypis-oken')!, sequentialIds());
const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const sheetsOf = (model: Model, scheduleId: string) =>
  Object.values(model.sheets).filter((s) => s.drawings.some((d) => d.source.id === scheduleId));
const itemsOf = (scheduleId: string) =>
  computeSchedule(m, m.schedules[scheduleId]!).rows.filter((r) => r.kind === 'item');

describe('vypis-oken 3: tabulka a karty', () => {
  it(`${T} 3: karty – na každý řádek výkazu jedna, s označením, počtem, obrázkem a údaji`, () => {
    const ps = drawScheduleTable(m, 'schedule-windows')!.primitives;
    const items = itemsOf('schedule-windows');
    expect(texts(ps).filter((t) => t === 'Schéma (zvenku)')).toHaveLength(items.length);
    expect(texts(ps).filter((t) => / ks$/.test(t) && !t.startsWith('Celkem'))).toHaveLength(items.length);
    expect(texts(ps)).toContain('Celkem: počet 13 ks');
    expect(ps.filter((p) => p.source.role === 'rám').length).toBeGreaterThan(items.length);
  });

  it(`${T} 3: přepnutí podoby nemění údaje, jen rozložení`, () => {
    const f = fixture();
    f.run('schedule.update', { scheduleId: 'schedule-doors', form: 'cards' });
    expect(f.model.schedules['schedule-doors']?.form).toBe('cards');
    const asTable = { ...m, schedules: { ...m.schedules } };
    asTable.schedules['schedule-windows'] = { ...m.schedules['schedule-windows']!, form: 'table' };
    const cells = (x: Model) => new Set(texts(drawScheduleTable(x, 'schedule-windows')!.primitives));
    for (const t of ['Okno jednokřídlé', 'HS portál', '900 × 1200']) {
      expect(cells(m)).toContain(t);
      expect(cells(asTable)).toContain(t);
    }
  });
});

describe('vypis-oken 4, 5: na výkrese', () => {
  it(`${T} 4: obrázek na výkrese je celý a v měřítku – stejná kresba, jen posunutá`, () => {
    const def = m.schedules['schedule-doors']!;
    const on = drawScheduleTable(m, def.id)!.primitives;
    for (const r of itemsOf(def.id)) {
      const pic = schedulePicture(m, def, r.pictureOf)!;
      const first = pic.primitives.find((p) => p.source.role === 'rám')!;
      const w = envelope({ scale: 1, primitives: [first] })!;
      const same = on.filter((p) => {
        if (p.source.role !== 'rám') return false;
        const e = envelope({ scale: 1, primitives: [p] })!;
        return (
          Math.abs(e.max.x - e.min.x - (w.max.x - w.min.x)) < 1e-6 &&
          Math.abs(e.max.y - e.min.y - (w.max.y - w.min.y)) < 1e-6
        );
      });
      expect(same.length).toBeGreaterThan(0);
    }
  });

  it(`${T} 5: dlouhý výpis pokračuje na dalších listech, každý řádek je právě jednou a nic nesahá do razítka`, () => {
    const sheets = sheetsOf(m, 'schedule-doors');
    expect(sheets.length).toBeGreaterThan(1);
    const seen = sheets.flatMap((s) => {
      const c = composeSheet(m, s.id)!;
      const { rect } = c.drawings[0]!;
      const block = sheetBlockRect(m, s, c.frame);
      const { frame } = c;
      expect(rect.x).toBeGreaterThanOrEqual(frame.x);
      expect(rect.x + rect.w).toBeLessThanOrEqual(frame.x + frame.w);
      expect(rect.y).toBeGreaterThanOrEqual(frame.y);
      expect(rect.y + rect.h).toBeLessThanOrEqual(frame.y + frame.h);
      const over = rect.x + rect.w > block.x && rect.y < block.y + block.h;
      expect(over).toBe(false);
      return texts(c.drawings[0]!.content!.primitives).filter((t) => /^D\d+$/.test(t));
    });
    expect(seen).toEqual(itemsOf('schedule-doors').map((r) => r.cells['mark']));
    const titles = sheets.map((s) => composeSheet(m, s.id)!.drawings[0]!.title?.text);
    expect(titles.slice(0, 2)).toEqual(['Výpis dveří', 'Výpis dveří – pokračování']);
  });

  it(`${T} 5: tabulka se zlomí do sloupců vedle sebe, záhlaví má každý; zpět na jeden kus`, () => {
    const h = fixture();
    for (let i = 0; i < 12; i++)
      h.run('wall.create', {
        ...{ storeyId: h.storeyId, typeId: h.type('Zdivo 300') },
        path: { kind: 'line', start: { x: 0, y: i * 2000 }, end: { x: 3000 + i * 100, y: i * 2000 } },
      });
    h.run('schedule.update', { scheduleId: 'schedule-walls', itemize: true, groupBy: [] });
    const [sheetId, drawingId] = h.run('sheet.place', {
      source: { kind: 'schedule', id: 'schedule-walls' },
    }) as [string, string];
    const box = () => composeSheet(h.model, sheetId)!.drawings[0]!;
    const heads = () => texts(box().content!.primitives).filter((t) => t === 'Značka').length;
    const before = box().rect;
    h.run('sheet.scheduleLayout', { sheetId, drawingId, columnHeight: 40 });
    const after = box().rect;
    expect(heads()).toBeGreaterThan(1);
    expect(after.h).toBeLessThanOrEqual(40);
    expect(after.w).toBeGreaterThan(before.w);
    // Levý horní roh zůstal na místě.
    expect([after.x, after.y + after.h].map((v) => v.toFixed(3))).toEqual(
      [before.x, before.y + before.h].map((v) => v.toFixed(3)),
    );
    h.run('sheet.scheduleLayout', { sheetId, drawingId, columnHeight: null });
    expect(heads()).toBe(1);
  });

  it(`${T} 5: řádek se nedělí a záhlaví skupiny nezůstane na konci sloupce samo`, () => {
    expect(breakRows([10, 10, 10], 25)).toEqual([
      { from: 0, to: 2 },
      { from: 2, to: 3 },
    ]);
    expect(breakRows([10, 10, 10], 25, (k) => k === 1)).toEqual([
      { from: 0, to: 1 },
      { from: 1, to: 3 },
    ]);
    expect(breakRows([40, 5], 25)).toEqual([
      { from: 0, to: 1 },
      { from: 1, to: 2 },
    ]);
  });

  it(`${T} 5: umístění na výkresy je jeden krok Zpět a přibylý řádek se na listech neztratí`, () => {
    const h = fixture();
    const before = Object.keys(h.model.sheets).length;
    h.run('sheet.placeSchedule', { scheduleId: 'schedule-doors' });
    expect(Object.keys(h.model.sheets)).toHaveLength(before + 1);
    const last = Object.values(h.model.sheets).at(-1)!.drawings[0]!;
    expect(last.source.layout?.to).toBeNull();
    h.editor.undo();
    expect(Object.keys(h.model.sheets)).toHaveLength(before);
    expect(h.editor.execute('sheet.placeSchedule', { scheduleId: 'neni' }).ok).toBe(false);
  });
});

it(`${T} 5: v PDF jsou obrázky čarami, ne rastrem – zápis žádnou čáru výkazu nevynechá`, () => {
  const [sheet] = sheetsOf(m, 'schedule-windows');
  const d = composeSheet(m, sheet!.id)!.drawings[0]!.content!;
  expect(d.primitives.every((p) => p.kind === 'line' || p.kind === 'text')).toBe(true);
  const box = envelope(d)!;
  const out = new Content({ layer: (n) => n, alpha: () => 'A' }, false);
  const at = (p: { x: number; y: number }) => ({ x: p.x - box.min.x, y: box.max.y - p.y });
  const clip = { x0: 0, y0: 0, x1: box.max.x - box.min.x, y1: box.max.y - box.min.y };
  const pens = m.display.penTable;
  const target = { out, palette: palette('color'), pens, at, scale: 1, clip, layersOf: () => [] };
  const drawn = d.primitives.filter((p) => p.kind === 'line');
  paintDrawing(target as unknown as PaintTarget, { ...d, primitives: drawn });
  const strokes = out
    .toString()
    .split('\n')
    .filter((l) => /(^| )[Ss]$/.test(l));
  expect(strokes).toHaveLength(drawn.length);
});
