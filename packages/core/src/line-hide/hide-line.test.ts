// Skrýt čáru – akceptační list docs/STAV-skryt-caru.md (příklady 1–8), půdorys, řez a list.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { sectionStoreyLevels } from '../section/storey-levels.ts';
import { sourceBox, sourceDrawing } from '../sheet/source.ts';
import type { Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { isEdgeLine } from './edges.ts';
import { hiddenLineInfos } from './drawing.ts';
import { crossSection, drawnOn, lineScene, notLines } from './testing.ts';

const R = 'STAV-skryt-caru';
const plan = (f: Fixture, viewId: Id = f.viewId) => drawView(f.model, viewId);
const hide = (f: Fixture, viewId: Id, x: number, y: number, more: object = {}) =>
  f.run('view.hideLine', { viewId, at: { x, y }, ...more });
const states = (f: Fixture, viewId: Id) => hiddenLineInfos(f.model, viewId).map((i) => i.state);
const lengths = (f: Fixture, viewId: Id) => hiddenLineInfos(f.model, viewId).map((i) => Math.round(i.length));

describe('Skrýt čáru v půdorysu', () => {
  it(`${R} 1: klik na líc zdi skryje jen úsek od příčky k rohu (2000 mm), šrafy a výplně zůstanou`, () => {
    const { f } = lineScene();
    const before = plan(f);
    hide(f, f.viewId, 3000, 0);
    const after = plan(f);
    expect(drawnOn(before, 'y', 0)).toEqual([
      [0, 1875],
      [2000, 4000],
    ]);
    expect(drawnOn(after, 'y', 0)).toEqual([[0, 1875]]);
    expect(drawnOn(after, 'y', -300)).toEqual([[-300, 4300]]);
    expect(drawnOn(after, 'x', 4000)).toEqual([[0, 3000]]);
    expect(notLines(after)).toEqual(notLines(before));
    expect(lengths(f, f.viewId)).toEqual([2000]);
  });

  it(`${R} 2: jen tento výkres – uložený pohled, prvky, výkazy a plochy jsou beze změny`, () => {
    const { f } = lineScene();
    const [other = ''] = f.run('view.save', { viewId: f.viewId, name: 'Druhý' });
    const [before, drawn] = [f.model, plan(f, other)];
    hide(f, f.viewId, 3000, 0);
    expect(drawnOn(plan(f, other), 'y', 0)).toEqual(drawnOn(drawn, 'y', 0));
    // Prvky, místnosti i vztahy jsou tytéž objekty: výkazy, plochy a IFC se nemají z čeho změnit.
    const changed = (Object.keys(f.model) as (keyof Model)[]).filter((k) => f.model[k] !== before[k]);
    expect(changed).toEqual(['views']);
    expect(f.model.views[other]).toBe(before.views[other]);
  });

  it(`${R} 4: mezi dvěma body zmizí jen 1500 mm vnějšího líce`, () => {
    const { f } = lineScene();
    hide(f, f.viewId, 1000, -300, { extent: 'points', to: { x: 2500, y: -310 } });
    expect(drawnOn(plan(f), 'y', -300)).toEqual([
      [-300, 1000],
      [2500, 4300],
    ]);
  });

  it(`${R} 4: první bod na průsečíku – zmizí úsek čáry, na které leží i druhý bod`, () => {
    const { f } = lineScene();
    hide(f, f.viewId, 2000, 0, { extent: 'points', to: { x: 2000, y: 1000 } });
    expect(drawnOn(plan(f), 'x', 2000)).toEqual([[1000, 3000]]);
    hide(f, f.viewId, 2000, 0, { extent: 'points', to: { x: 2500, y: 0 } });
    expect(drawnOn(plan(f), 'y', 0)).toEqual([
      [0, 1875],
      [2500, 4000],
    ]);
  });

  it(`${R}, rozhodl 7: popiska ani značka prvku skrýt nejde`, () => {
    const source = { elementId: 'w', role: '' };
    const line = (role: string) =>
      isEdgeLine({ kind: 'line', points: [], source: { ...source, role } } as unknown as Primitive);
    for (const role of ['popiska okna', 'popiska dveří', 'značka typu', 'popisek prostupu', 'značka elektro'])
      expect([role, line(role)]).toEqual([role, false]);
    for (const role of ['obrys', 'pohledová hrana', 'rám']) expect([role, line(role)]).toEqual([role, true]);
  });

  it(`${R} 7: vrátit jde jednu i všechny a každý krok vrátí i Zpět`, () => {
    const { f } = lineScene();
    hide(f, f.viewId, 3000, 0);
    hide(f, f.viewId, 1000, 0);
    hide(f, f.viewId, 1000, -300);
    const ids = hiddenLineInfos(f.model, f.viewId).map((i) => i.line.id);
    f.run('view.unhideLines', { viewId: f.viewId, lineIds: [ids[1]] });
    expect(drawnOn(plan(f), 'y', 0)).toEqual([[0, 1875]]);
    expect(states(f, f.viewId)).toEqual(['hidden', 'hidden']);
    f.run('view.unhideLines', { viewId: f.viewId });
    expect(f.model.views[f.viewId]).not.toHaveProperty('hiddenLines');
    expect(drawnOn(plan(f), 'y', -300)).toEqual([[-300, 4300]]);
    f.editor.undo();
    expect(states(f, f.viewId)).toEqual(['hidden', 'hidden']);
    f.editor.undo();
    expect(states(f, f.viewId)).toHaveLength(3);
  });

  it(`${R}, rozhodl 2: společný obrys zdí patří po úsecích svým zdem, ne první z nich`, () => {
    const { f, walls } = lineScene();
    hide(f, f.viewId, 3000, 0);
    hide(f, f.viewId, 4300, 1000);
    const parts = hiddenLineInfos(f.model, f.viewId).map((i) => i.line.parts.map((p) => p.elementId));
    expect(parts).toEqual([[walls[2]], [walls[1]]]);
  });

  it(`${R}, rozhodl 6: oblouk je jedna čára, i když ho kresba skládá z úseček`, () => {
    const { f } = lineScene();
    const id = f.line({ x: 10000, y: 0 }, { x: 14000, y: 0 });
    f.run('wall.curve', { wallId: id, through: { x: 12000, y: -1000 } });
    const curve = plan(f).primitives.filter((p) => p.kind === 'line' && p.source.elementId === id);
    const pts = curve.flatMap((p) => (p.kind === 'line' ? p.points : []));
    const top = pts.reduce((a, b) => (Math.abs(b.y) > Math.abs(a.y) ? b : a));
    hide(f, f.viewId, top.x, top.y);
    const left = plan(f).primitives.filter((p) => p.kind === 'line' && p.source.elementId === id);
    const rest = left.flatMap((p) => (p.kind === 'line' ? p.points : []));
    // Zbude druhý líc a dvě čela, první líc zmizel celý.
    expect(rest.length).toBeLessThan(pts.length * 0.6);
    expect(lengths(f, f.viewId)[0]).toBeGreaterThan(4000);
  });

  it(`${R}, rozhodl 7: kóta ani prázdné místo skrýt nejde a řekne proč`, () => {
    const { f } = lineScene();
    const r = f.editor.execute('view.hideLine', { viewId: f.viewId, at: { x: 1000, y: 1500 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toContain('není viditelná čára prvku');
  });

  it(`${R}, rozhodl 9 a 10: kopie pohledu si čáry vezme s sebou, zámek vzhledu skrytí nebrání`, () => {
    const { f } = lineScene();
    hide(f, f.viewId, 3000, 0);
    const [copy = ''] = f.run('view.save', { viewId: f.viewId, name: 'Kopie' });
    f.run('view.setLock', { viewId: copy, locked: true });
    hide(f, copy, 1000, 0);
    expect(drawnOn(plan(f, copy), 'y', 0)).toEqual([]);
    expect(drawnOn(plan(f), 'y', 0)).toEqual([[0, 1875]]);
  });
});

describe('Skrýt čáru v řezu', () => {
  const at = (f: Fixture, s: Id): Vec2[] =>
    f.model.sections[s]!.hiddenLines!.flatMap((l) => l.parts[0]!.points);

  it(`${R} 3: svislá hrana, kterou kreslí dvě zdi přes sebe, zmizí jedním klikem celá`, () => {
    const { f } = lineScene();
    const s = crossSection(f);
    expect(drawnOn(drawSection(f.model, s), 'x', 5300)).toEqual([[0, 3000]]);
    hide(f, s, 5300, 1200);
    expect(drawnOn(drawSection(f.model, s), 'x', 5300)).toEqual([]);
    expect(f.model.sections[s]!.hiddenLines).toHaveLength(1);
  });

  it(`${R} 4: mezi průsečíky zmizí jen kus mezi nejbližšími čarami`, () => {
    const { f } = lineScene();
    const s = crossSection(f);
    hide(f, s, 1500, 3000, { extent: 'crossings' });
    expect(drawnOn(drawSection(f.model, s), 'y', 3000)).toEqual([
      // Do 700 vede značka výšky, ta ke zdi nepatří.
      [-600, 1000],
      [2875, 5300],
    ]);
  });

  it(`${R}, rozhodl 4: posun čáry řezu po délce vezme skrytou čáru s sebou, obrácení ji překlopí, natočení jinam ji ukáže a řekne to`, () => {
    const { f } = lineScene();
    const s = crossSection(f);
    hide(f, s, 5300, 1200);
    f.run('section.update', { sectionId: s, start: { x: -2000, y: 1500 } });
    expect(at(f, s).map((q) => q.x)).toEqual([6300, 6300]);
    expect(drawnOn(drawSection(f.model, s), 'x', 6300)).toEqual([]);
    // Řez je dlouhý 8 m: z druhé strany je táž hrana domu na 1 700 (rozhodl koordinátor 2. 1. 2027).
    f.run('section.update', { sectionId: s, direction: 'right' });
    expect(at(f, s).map((q) => q.x)).toEqual([1700, 1700]);
    // Totéž místo kreslí z druhé strany protější stěna: ta skrytá není, ukáže se. Zpátky je čára zase skrytá.
    expect(drawnOn(drawSection(f.model, s), 'x', 1700)).toEqual([[0, 3000]]);
    f.run('section.update', { sectionId: s, direction: 'left' });
    expect(drawnOn(drawSection(f.model, s), 'x', 6300)).toEqual([]);
    const r = f.editor.execute('section.update', { sectionId: s, end: { x: 6000, y: 2500 } });
    expect(r.ok && r.notes?.join()).toContain('1 skrytá čára se zase kreslí');
    expect(f.model.sections[s]).not.toHaveProperty('hiddenLines');
  });

  it(`${R} 8: list má stejnou kresbu a rozsah kresby ani konce úrovní se skrytím krajní čáry nehnou`, () => {
    const { f } = lineScene();
    const s = crossSection(f);
    const src = { kind: 'section', id: s } as const;
    const [box, levels] = [sourceBox(f.model, src), sectionStoreyLevels(f.model, s)];
    hide(f, s, 5300, 1200);
    expect(sourceBox(f.model, src)).toEqual(box);
    expect(sectionStoreyLevels(f.model, s)).toEqual(levels);
    expect(drawnOn(sourceDrawing(f.model, src)!, 'x', 5300)).toEqual([]);
  });
});
