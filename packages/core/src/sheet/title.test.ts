// Titulek kresby (připomínka uživatele 2026-12-12 k V2): celý řádek je text s poli – uživatel přepíše celý
// (číslo i měřítko smí smazat nebo přesunout), pole se dál počítají; titulek jde přesunout nezávisle na
// rámečku, přichytí se pod / nad kresbu, k levému okraji a ke středu, s kresbou jede.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Model } from '../model/types.ts';
import { composeSheet } from './compose.ts';
import { drawingRect } from './layout.ts';
import { sheetLook } from './look.ts';
import { aboveY, defaultTitlePos, snapTitle } from './title.ts';

const T = 'navrh-vykresove-listy / titulek kresby';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return (r.created ?? []) as string[];
  };
  const m = (): Model => h.editor.model;
  const storeyId = Object.keys(m().storeys)[0];
  const [sheetId = '', viewId = '', drawingId = ''] = run('sheet.place', {
    source: { kind: 'storey', id: storeyId },
  });
  run('view.setScale', { viewId, scale: 50 });
  const title = () => composeSheet(m(), sheetId)?.drawings[0]?.title ?? null;
  return { h, run, m, sheetId, viewId, drawingId, title };
}

describe(`${T}: text s poli`, () => {
  it(`${T}: výchozí řádek „číslo  NÁZEV  měřítko“, přepis celého řádku, pole se dál počítají, Zpět`, () => {
    const x = setup();
    const name = x.m().views[x.viewId]?.name.toUpperCase();
    expect(x.title()?.text).toBe(`1  ${name}  1:50`);
    // Celý řádek: číslo smazané, měřítko přesunuté dopředu, připsaný text.
    x.run('sheet.setDrawingTitle', {
      sheetId: x.sheetId,
      drawingId: x.drawingId,
      title: '{Měřítko} Půdorys – detail',
    });
    expect(x.title()?.text).toBe('1:50 Půdorys – detail');
    x.run('view.setScale', { viewId: x.viewId, scale: 20 });
    expect(x.title()?.text).toBe('1:20 Půdorys – detail');
    // Bez polí = pevný text; neznámé pole zůstane vidět.
    x.run('sheet.setDrawingTitle', { sheetId: x.sheetId, drawingId: x.drawingId, title: 'Jen text {Nic}' });
    expect(x.title()?.text).toBe('Jen text {Nic}');
    x.h.editor.undo();
    expect(x.title()?.text).toBe('1:20 Půdorys – detail');
    x.run('sheet.setDrawingTitle', { sheetId: x.sheetId, drawingId: x.drawingId, title: null });
    expect(x.title()?.text).toBe(`1  ${name}  1:20`);
  });

  it(`${T}: vzor výkresu platí pro kresby bez vlastního řádku; přepis kresby má přednost`, () => {
    const x = setup();
    x.run('sheet.setTitleTemplate', { sheetId: x.sheetId, template: '{Název pohledu} ({Měřítko})' });
    const name = x.m().views[x.viewId]?.name.toUpperCase();
    expect(x.title()?.text).toBe(`${name} (1:50)`);
    x.run('sheet.setDrawingTitle', { sheetId: x.sheetId, drawingId: x.drawingId, title: 'Vlastní' });
    expect(x.title()?.text).toBe('Vlastní');
    x.run('sheet.setDrawingTitle', { sheetId: x.sheetId, drawingId: x.drawingId, title: '' });
    x.run('sheet.setTitleTemplate', { sheetId: x.sheetId, template: null });
    expect(x.title()?.text).toBe(`1  ${name}  1:50`);
  });
});

describe('revize 2026-12-24 / 18: číslování kreseb', () => {
  it('výkaz a kresba bez čísla v titulku řadu čísel nepřeruší', () => {
    const x = setup();
    const [scheduleId] = x.run('schedule.create', { name: 'Skladby', source: 'wall-types' });
    x.run('sheet.place', { sheetId: x.sheetId, source: { kind: 'schedule', id: scheduleId } });
    const plan = (at: number) =>
      x.run('sheet.place', {
        sheetId: x.sheetId,
        source: { kind: 'storey', id: Object.keys(x.m().storeys)[0] },
        at: { x: at, y: 100 },
      });
    plan(100);
    plan(300);
    const drawings = () => composeSheet(x.m(), x.sheetId)?.drawings ?? [];
    const numbers = () => drawings().map((d) => d.title?.text.match(/^(\d+) {2}/)?.[1] ?? null);
    expect(numbers()).toEqual(['1', null, '2', '3']);
    const second = drawings()[2]?.drawing.id;
    x.run('sheet.setDrawingTitle', { sheetId: x.sheetId, drawingId: second, showTitle: false });
    expect(numbers()).toEqual(['1', null, null, '2']);
    // Výkaz, kterému uživatel číslo do titulku připíše, se počítá.
    x.run('sheet.setDrawingTitle', {
      sheetId: x.sheetId,
      drawingId: drawings()[1]?.drawing.id,
      title: '{Číslo kresby}  {Název pohledu}',
    });
    expect(numbers()).toEqual(['1', '2', null, '3']);
  });
});

describe(`${T}: poloha`, () => {
  it(`${T}: titulek nad kresbou jede s kresbou; null vrátí polohu pod kresbu; Zpět`, () => {
    const x = setup();
    const rect = () => drawingRect(x.m(), x.m().sheets[x.sheetId]?.drawings[0] ?? (undefined as never));
    const below = x.title()?.rect;
    expect(below && below.y + below.h).toBeLessThan(rect().y);
    const r0 = rect();
    x.run('sheet.setTitlePos', {
      sheetId: x.sheetId,
      drawingId: x.drawingId,
      pos: { x: r0.w / 2, y: r0.h + 4, align: 'center' },
    });
    const above = x.title();
    expect(above?.rect.y).toBeGreaterThan(r0.y + r0.h);
    expect((above?.rect.x ?? 0) + (above?.rect.w ?? 0) / 2).toBeCloseTo(r0.x + r0.w / 2, 6);
    const d = x.m().sheets[x.sheetId]?.drawings[0];
    x.run('sheet.moveDrawing', {
      sheetId: x.sheetId,
      drawingId: x.drawingId,
      at: { x: (d?.at.x ?? 0) + 30, y: (d?.at.y ?? 0) - 10 },
    });
    expect(x.title()?.rect.x).toBeCloseTo((above?.rect.x ?? 0) + 30, 6);
    expect(x.title()?.rect.y).toBeCloseTo((above?.rect.y ?? 0) - 10, 6);
    x.h.editor.undo();
    x.run('sheet.setTitlePos', { sheetId: x.sheetId, drawingId: x.drawingId, pos: null });
    expect(x.title()?.rect).toEqual(below);
  });

  it(`${T}: přichycení pod / nad kresbu, k levému okraji a ke středu; Alt nepřichytí`, () => {
    const look = sheetLook(houseEditor().editor.model.display);
    const r = { x: 100, y: 100, w: 120, h: 80 };
    const below = defaultTitlePos(look).y;
    // Kousek pod výchozí polohou, levý konec u okraje → výchozí poloha.
    expect(snapTitle(look, r, { left: 1.5, y: below - 1, width: 40, align: 'left' }, 3, false)).toEqual({
      x: 0,
      y: below,
      align: 'left',
    });
    // Střed titulku u středu kresby, nad kresbou → na střed nad kresbu.
    const up = snapTitle(look, r, { left: 41, y: aboveY(r) - 1, width: 40, align: 'left' }, 3, false);
    expect(up).toEqual({ x: 60, y: aboveY(r), align: 'center' });
    // Daleko od všeho = volná poloha; Alt = bez přichycení.
    expect(snapTitle(look, r, { left: 25, y: 30, width: 40, align: 'left' }, 3, false)).toEqual({
      x: 25,
      y: 30,
      align: 'left',
    });
    expect(snapTitle(look, r, { left: 1, y: below, width: 40, align: 'left' }, 3, true)).toEqual({
      x: 1,
      y: below,
      align: 'left',
    });
  });

  it(`${T}: dlouhý titulek se zmenší, aby se neuřízl o okraj papíru; krátký má výšku z nastavení`, () => {
    const x = setup();
    const normal = sheetLook(x.m().display).g.titleHeight;
    const at = { sheetId: x.sheetId, drawingId: x.drawingId };
    expect(x.title()?.h).toBe(normal);
    x.run('sheet.setDrawingTitle', {
      ...at,
      title: 'Půdorys s kótami, skladbami a výpisem místností '.repeat(6),
    });
    const [sheet, long] = [composeSheet(x.m(), x.sheetId)!, x.title()!];
    const right = sheet.frame.x + sheet.frame.w;
    expect(long.h).toBeLessThan(normal);
    expect(long.rect.x + long.rect.w).toBeCloseTo(right, 6);
    const drawn = sheet.paper.primitives.find((p) => p.source.role === 'drawingTitle' && p.kind === 'text');
    expect(drawn).toMatchObject({ heightMm: long.h });
  });
});
