// Skryté čáry po změně modelu – docs/STAV-skryt-caru.md (příklady 5 a 6, rozhodl Code 3–5).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import type { Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { hiddenLineInfos } from './drawing.ts';
import { crossSection, drawnOn, lineScene } from './testing.ts';

const R = 'STAV-skryt-caru';
const free = (f: Fixture): Id => f.line({ x: 10000, y: 0 }, { x: 13000, y: 0 });
const plan = (f: Fixture) => drawView(f.model, f.viewId);
const hide = (f: Fixture, viewId: Id, x: number, y: number, more: object = {}) =>
  f.run('view.hideLine', { viewId, at: { x, y }, ...more });
const states = (f: Fixture, viewId: Id = f.viewId) => hiddenLineInfos(f.model, viewId).map((i) => i.state);

describe('Skrytá čára po změně modelu', () => {
  it(`${R} 5: posunutá zeď vezme skrytý líc s sebou`, () => {
    const { f } = lineScene();
    const id = free(f);
    hide(f, f.viewId, 11000, 0);
    f.run('selection.move', { wallIds: [id], vector: { x: 0, y: 500, z: 0 } });
    expect(drawnOn(plan(f), 'y', 500)).toEqual([]);
    expect(drawnOn(plan(f), 'y', 800)).toEqual([[10000, 13000]]);
    expect(states(f)).toEqual(['hidden']);
  });

  it(`${R}, rozhodl 17: zeď posunutá podél osy neskryje kus líce za příčkou, na který se nekliklo`, () => {
    const { f } = lineScene();
    const id = free(f);
    f.line({ x: 12000, y: 0 }, { x: 12000, y: -2000 }, { typeId: f.type('Příčka 125'), autoConnect: true });
    const own = () => drawnOn(plan(f), 'y', 0).filter(([from]) => from > 9000);
    const [left, right] = own();
    expect([left?.[0], right?.[1]]).toEqual([10000, 13000]);
    hide(f, f.viewId, 11000, 0);
    expect(own()).toEqual([right]);
    f.run('selection.move', { wallIds: [id], vector: { x: 500, y: 0, z: 0 } });
    expect(f.wall(id).path.start.x).toBe(10500);
    // Za příčkou se líc kreslí dál celý a výkres řekne, že je část skryté čáry zase vidět.
    expect(own()).toEqual([[right?.[0], 13500]]);
    expect(states(f)).toEqual(['shown']);
  });

  it(`${R} 6: změna tloušťky – líc leží jinde, čára se kreslí a výkres to hlásí; Zpět skrytí vrátí`, () => {
    const { f } = lineScene();
    const id = free(f);
    hide(f, f.viewId, 11000, 300);
    f.run('wall.setType', { wallIds: [id], typeId: f.type('Příčka 125') });
    expect(drawnOn(plan(f), 'y', 125)).toEqual([[10000, 13000]]);
    expect(states(f)).toEqual(['shown']);
    f.editor.undo();
    expect(drawnOn(plan(f), 'y', 300)).toEqual([]);
    expect(states(f)).toEqual(['hidden']);
  });

  it(`${R}, rozhodl 5: prodloužená zeď ukáže jen přírůstek`, () => {
    const { f } = lineScene();
    const id = free(f);
    hide(f, f.viewId, 11000, 0);
    f.run('wall.moveEndpoint', { wallId: id, end: 'end', point: { x: 14000, y: 0 } });
    expect(drawnOn(plan(f), 'y', 0).filter(([a]) => a > 9000)).toEqual([[13000, 14000]]);
  });

  it(`${R}, rozhodl 3 a 4: smazaný prvek si vezme jen svůj díl, společná čára druhého zůstane skrytá`, () => {
    const { f, walls } = lineScene();
    const s = crossSection(f);
    hide(f, s, 5300, 1200);
    f.run('selection.delete', { wallIds: [walls[0]] });
    expect(drawnOn(drawSection(f.model, s), 'x', 5300)).toEqual([]);
    expect(f.model.sections[s]!.hiddenLines![0]!.parts.map((p) => p.elementId)).toEqual([walls[1]]);
    const r = f.editor.execute('selection.delete', { wallIds: [walls[1]] });
    expect(r.ok && r.notes?.join()).toContain('záznam zanikl se smazaným prvkem');
    expect(f.model.sections[s]).not.toHaveProperty('hiddenLines');
  });

  it(`${R}: nová zeď na místě skryté čáry se kreslí a výkres to hlásí`, () => {
    const { f } = lineScene();
    free(f);
    hide(f, f.viewId, 11000, 0);
    // Zateplená zeď přiléhá jiným materiálem, na spáře je hranice vrstvy obou zdí.
    f.run('view.setDetail', { viewId: f.viewId, detail: 'medium' });
    f.line({ x: 10500, y: -465 }, { x: 12000, y: -465 }, { typeId: f.type('Obvodová zateplená 465') });
    expect(drawnOn(plan(f), 'y', 0).filter(([a]) => a > 9000)).toEqual([[10500, 12000]]);
    expect(states(f)).toEqual(['shown']);
    hide(f, f.viewId, 11000, 0);
    expect(drawnOn(plan(f), 'y', 0).filter(([a]) => a > 9000)).toEqual([]);
  });

  it(`${R}: skrytý prvek čáru nekreslí – záznam počká a po odkrytí platí`, () => {
    const { f } = lineScene();
    const id = free(f);
    hide(f, f.viewId, 11000, 0);
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [id] });
    expect(states(f)).toEqual(['absent']);
    f.run('view.unhideElements', { viewId: f.viewId });
    expect(states(f)).toEqual(['hidden']);
  });

  it(`${R}, rozhodl 4: v řezu jde čára i se změnou výšky podlaží`, () => {
    const { f } = lineScene();
    const s = crossSection(f);
    hide(f, s, 5300, 1200);
    f.run('storey.update', { storeyId: f.storeyId, elevation: 200 });
    expect(drawnOn(drawSection(f.model, s), 'x', 5300)).toEqual([]);
  });

  it(`${R}, rozhodl 18: rozdělení zdi skrytý líc neukáže, smazaná část si vezme jen svůj díl a sloučení ho vrátí jedné zdi`, () => {
    const { f } = lineScene();
    const id = free(f);
    hide(f, f.viewId, 11000, 0);
    const [part = ''] = f.run('wall.split', { wallId: id, point: { x: 12000, y: 0 } });
    const own = () => drawnOn(plan(f), 'y', 0).filter(([from]) => from > 9000);
    const owners = () => f.model.views[f.viewId]!.hiddenLines?.map((l) => l.parts.map((p) => p.elementId));
    expect(own()).toEqual([]);
    expect(states(f)).toEqual(['hidden']);
    expect(owners()).toEqual([[id, part]]);
    f.run('wall.delete', { wallIds: [part] });
    expect([own(), owners()]).toEqual([[], [[id]]]);
    f.editor.undo();
    f.run('wall.deleteNode', { wallId: id, end: 'end' });
    expect(own()).toEqual([]);
    expect(states(f)).toEqual(['hidden']);
  });

  it(`${R}, rozhodl 18: čáry skryté u dvou zdí zůstanou skryté i po jejich sloučení`, () => {
    const { f } = lineScene();
    const id = free(f);
    f.run('wall.split', { wallId: id, point: { x: 12000, y: 0 } });
    hide(f, f.viewId, 11000, 0);
    hide(f, f.viewId, 12500, 0);
    const own = () => drawnOn(plan(f), 'y', 0).filter(([from]) => from > 9000);
    expect(own()).toEqual([]);
    f.run('wall.deleteNode', { wallId: id, end: 'end' });
    expect(own()).toEqual([]);
    expect(states(f)).toEqual(['hidden', 'hidden']);
  });

  it(`${R}, rozhodl 18: v řezu dostane rozdělenou čáru jen část, která ji kreslí`, () => {
    const { f, walls } = lineScene();
    const s = crossSection(f);
    hide(f, s, 1500, 3000, { extent: 'crossings' });
    const before = drawnOn(drawSection(f.model, s), 'y', 3000);
    f.run('wall.split', { wallId: walls[0], point: { x: 3000, y: 3000 } });
    expect(drawnOn(drawSection(f.model, s), 'y', 3000)).toEqual(before);
    const parts = f.model.sections[s]!.hiddenLines!.flatMap((l) => l.parts.map((p) => p.elementId));
    expect(new Set(parts).size).toBe(parts.length);
    expect(states(f, s)).toEqual(['hidden']);
  });
});
