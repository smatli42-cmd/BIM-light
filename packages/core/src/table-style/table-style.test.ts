// Styly tabulek výkazů (docs/STAV-styly-tabulek.md, akceptační list 1–7). Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { scheduleTable } from '../schedule/table.ts';
import { packStandards } from '../standards/package.ts';
import { fixture } from '../testing/fixture.ts';
import { scheduleBaseStyle, scheduleStyle, tableStyles } from './resolve.ts';

import { texts, lines, fills, must, project, ROOMS, T, width } from './testing.ts';

describe(T, () => {
  it(`${T} 1: bez stylu drží rozměry a pera z grafiky listu, prázdná odchylka nic nezapíše`, () => {
    const { f, id, draw, look, places } = project();
    const before = draw();
    const row = places().rows.map((r) => r.top - r.bottom);
    expect(new Set(row)).toEqual(new Set([5]));
    expect(new Set(lines(before).map((l) => l.stroke.pen))).toEqual(new Set([5, 2]));
    expect(texts(before).every((t) => t.font === undefined && t.heightMm === 2.5 && !t.plain)).toBe(true);
    look({ pad: 1.5 });
    expect(f.model.schedules[id]?.look).toBeUndefined();
    look({ pad: 3 });
    expect(draw()).not.toEqual(before);
    look({ pad: 1.5 });
    expect(f.model.schedules[id]?.look).toBeUndefined();
    expect(draw()).toEqual(before);
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-vychozi' });
    expect(draw()).toEqual(before);
  });

  it(`${T} 2: každá část má vlastní písmo, barvu, podklad a zarovnání; přenést vzhled ho zkopíruje`, () => {
    const { draw, look, style } = project();
    look({
      parts: {
        head: {
          font: 'Arial',
          size: 3,
          italic: true,
          upper: true,
          spacing: 0.2,
          color: '#ffffff',
          fill: '#26323f',
          align: 'center',
        },
      },
    });
    const head = texts(draw()).find((t) => t.text === 'NÁZEV');
    expect(head).toMatchObject({
      font: 'Arial',
      heightMm: 3,
      italic: true,
      spacingMm: 0.2,
      color: '#ffffff',
      align: 'center',
      plain: true,
    });
    expect(fills(draw())).toHaveLength(1);
    expect(fills(draw())[0]?.color).toBe('#26323f');
    look({ copyPart: { from: 'head', to: 'total' } });
    expect(style().parts.total).toEqual(style().parts.head);
    expect(texts(draw()).find((t) => t.text === 'CELKEM')).toMatchObject({ color: '#ffffff' });
    look({ zebra: '#eeeeee', parts: { side: { bold: true } } });
    expect(texts(draw()).find((t) => t.text === '1.01')?.bold).toBe(true);
    expect(texts(draw()).find((t) => t.text === 'Zádveří')?.bold).toBe(false);
    // Druhý řádek skupiny; první řádek další skupiny ne.
    expect(fills(draw()).filter((x) => x.color === '#eeeeee')).toHaveLength(1);
  });

  it(`${T} 2: svislé zarovnání posune text v řádku, který je vyšší než text`, () => {
    const { draw, look } = project();
    look({ heights: { row: 12 } });
    const y = (valign: string) => {
      look({ parts: { row: { valign } } });
      return texts(draw()).find((t) => t.text === 'Zádveří')?.at.y ?? 0;
    };
    const [top, middle, bottom] = [y('top'), y('middle'), y('bottom')];
    expect(top - middle).toBeCloseTo(3.5);
    expect(middle - bottom).toBeCloseTo(3.5);
  });

  it(`${T} 3: čára má pero, druh a barvu, nebo žádnou; rychlé volby`, () => {
    const { draw, look, style } = project();
    look({ linePreset: 'none' });
    expect(lines(draw())).toEqual([]);
    look({ linePreset: 'outline' });
    expect(lines(draw())).toHaveLength(1);
    expect(lines(draw())[0]).toMatchObject({ closed: true, stroke: { pen: 5 } });
    look({ linePreset: 'horizontal' });
    const flat = lines(draw());
    expect(flat.length).toBeGreaterThan(3);
    expect(flat.every((l) => l.points[0]?.y === l.points[1]?.y)).toBe(true);
    look({ linePreset: 'all' });
    expect(style().lines).toMatchObject({
      outer: { pen: 5 },
      head: { pen: 4 },
      side: { pen: 2 },
      total: { pen: 4 },
    });
    look({ lines: { total: { pen: 6, lineType: 'dashed', color: '#aa0000' } } });
    expect(lines(draw()).some((l) => l.stroke.pen === 6 && l.stroke.color === '#aa0000')).toBe(true);
    // Barva u vypnuté čáry ji zapne.
    look({ linePreset: 'none' });
    look({ lines: { row: { color: '#00aa00' } } });
    expect(style().lines.row).toMatchObject({ pen: 3, color: '#00aa00' });
    // Obrys se mění celý, i dolní hrana, která má ve výchozím vzhledu vlastní čáru.
    look({ lines: { outer: { pen: 7 } } });
    expect(style().bottomLine).toBeNull();
  });

  it(`${T} 4: užší sloupec zalomí text a řádek naroste, výška řádku je nejmenší, vše jeden krok Zpět`, () => {
    const { f, draw, look, places } = project();
    const before = f.model;
    look({ columns: { name: { width: 20 } } });
    expect(width(places().columns[1])).toBe(20);
    const wrapped = places().rows.map((r) => r.top - r.bottom);
    expect(Math.max(...wrapped)).toBeGreaterThan(8);
    expect(texts(draw()).map((t) => t.text)).not.toContain('Obývací pokoj s kuchyňským koutem');
    f.editor.undo();
    expect(f.model).toEqual(before);
    look({ heights: { row: 9 } });
    const rows = places().rows.filter((r) => r.kind === 'row');
    expect(rows.map((r) => r.top - r.bottom)).toEqual([9, 9, 9]);
    look({ columns: { name: { width: 60 } } });
    look({ fitText: true });
    expect(width(places().columns[1])).toBeGreaterThan(60);
  });

  it(`${T} 4: celková šířka sedí přesně, sloupce drží poměr`, () => {
    const { look, places } = project();
    look({ totalWidth: 180 });
    expect(places().width).toBeCloseTo(180);
    const [number, name] = places().columns.map(width);
    expect(name).toBeGreaterThan(number ?? 0);
    look({ totalWidth: 97.3, parts: { row: { font: 'Times New Roman' } } });
    expect(places().width).toBeCloseTo(97.3);
  });

  it(`${T} 5: změna stylu se projeví ve všech výkazech, odchylka jen u jednoho`, () => {
    const { f, id, other, look, style } = project();
    f.run('schedule.setStyle', { scheduleIds: [id, other], styleId: 'tabulka-technicky' });
    look({ parts: { head: { fill: '#dde3e8' } } });
    expect(style(other).parts.head.fill).toBeNull();
    // Styl se změní jinde než odchylka: u výkazu platí obojí.
    f.run('tableStyle.update', { styleId: 'tabulka-technicky', pad: 2.5 });
    expect([style().pad, style(other).pad, style().parts.head.fill]).toEqual([2.5, 2.5, '#dde3e8']);
    f.run('tableStyle.save', { scheduleId: id });
    expect(style(other).parts.head.fill).toBe('#dde3e8');
    expect(f.model.schedules[id]?.look).toEqual({ styleId: 'tabulka-technicky' });
    look({ pad: 5 });
    f.run('schedule.resetLook', { scheduleId: id });
    expect(style().pad).toBe(2.5);
  });

  it(`${T} 5: vlastní styl – založit, přejmenovat, smazat; smazaný vzhled tabulky nezmění`, () => {
    const { f, id, other, draw, look } = project();
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-tmave-zahlavi' });
    look({ columns: { name: { width: 30 } }, parts: { row: { size: 2 } } });
    const [own = ''] = f.run('tableStyle.create', { name: 'Kancelář', scheduleId: id });
    f.run('schedule.setStyle', { scheduleIds: [other], styleId: own });
    expect(() => f.run('tableStyle.create', { name: ' kancelář ', fromStyleId: own })).toThrow(/už je/);
    f.run('tableStyle.update', { styleId: own, name: 'Kancelář 2027' });
    expect(tableStyles(f.model).at(-1)?.name).toBe('Kancelář 2027');
    look({ zebra: '#eeeeee' });
    const before = [draw(), draw(other)];
    f.run('tableStyle.delete', { styleId: own });
    expect([draw(), draw(other)]).toEqual(before);
    const def = f.model.schedules[id];
    expect(def && scheduleBaseStyle(f.model, def).name).toBe('Výchozí');
    expect(() => f.run('tableStyle.update', { styleId: 'tabulka-vychozi', pad: 2 })).toThrow(/Výchozí/);
    expect(() => f.run('tableStyle.delete', { styleId: 'tabulka-knizni' })).toThrow(/smazat nejde/);
  });

  it(`${T} 5: výkaz převzatý do jiného projektu si vzhled vlastního stylu nese`, () => {
    const { f, id, look, style } = project();
    look({ pad: 4, parts: { head: { fill: '#123456' } } });
    const [own = ''] = f.run('tableStyle.create', { name: 'Kancelář', scheduleId: id });
    const pack = packStandards(f.model, fixture().model, { schedules: [id] });
    const def = pack.model.schedules[id];
    expect(def?.look?.styleId).not.toBe(own);
    expect(def && scheduleStyle(pack.model, def).parts).toEqual(style().parts);
  });

  it(`${T} 5: převzatý výkaz vypadá stejně i tam, kde je styl programu upravený`, () => {
    const { f, id, look, style } = project();
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-technicky' });
    look({ pad: 3 });
    const target = fixture();
    target.run('tableStyle.update', {
      styleId: 'tabulka-technicky',
      zebra: '#eeeeee',
      parts: { row: { size: 4 } },
    });
    const def = must(packStandards(f.model, target.model, { schedules: [id] }).model.schedules[id]);
    expect(scheduleStyle(target.model, def)).toMatchObject({ parts: style().parts, zebra: null, pad: 3 });
  });

  it(`${T} 6: šířka ve stylu patří druhu výkazu, ne názvu sloupce`, () => {
    const { f, id, other, look, places } = project();
    f.run('schedule.setStyle', { scheduleIds: [id, other], styleId: 'tabulka-technicky' });
    const was = width(places(other).columns[1]);
    look({ columns: { name: { width: 50, label: 'Účel' } } });
    f.run('tableStyle.save', { scheduleId: id });
    expect(width(places().columns[1])).toBe(50);
    expect(width(places(other).columns[1])).toBe(was);
    const [second = ''] = f.run('schedule.create', { source: ROOMS, name: 'Druhá', fields: ['name'] });
    f.run('schedule.setStyle', { scheduleIds: [second], styleId: 'tabulka-technicky' });
    expect(width(places(second).columns[0])).toBe(50);
    expect(() => look({ columns: { neni: { width: 20 } } })).toThrow(/nezná pole/);
    expect(() => look({ columns: { name: { width: 2 } } })).toThrow(/nejméně 4/);
  });

  it(`${T} 6: nadpis a desetinná místa platí i v součtu a v okně, jiný styl je nezahodí`, () => {
    const { f, id, look } = project();
    look({ columns: { area: { label: 'Výměra', decimals: 1 } } });
    f.run('schedule.setStyle', { scheduleIds: [id], styleId: 'tabulka-knizni' });
    const t = scheduleTable(f.model, id);
    expect(t?.columns[2]).toMatchObject({ label: 'Výměra', decimals: 1 });
    const items = t?.rows.filter((r) => r.kind === 'item').map((r) => Number(r.cells['area'])) ?? [];
    const total = Number(t?.rows.at(-1)?.cells['area']);
    expect(total).toBeCloseTo(items.reduce((a, b) => a + b, 0));
    expect(items.every((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9)).toBe(true);
  });
});
