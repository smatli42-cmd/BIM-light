// Příkaz ceiling.compose (podhledy P11): nový podhled místnosti, ukončení u stěn, zařízení a co se s čím vylučuje.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { buildSample } from '../../samples/build.ts';
import { CEILING_BARE } from '../../samples/scenes-podhledy.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const must = <V>(v: V | undefined): V => {
  if (v === undefined) throw new Error('chybí');
  return v;
};
const T = 'navrh-podhledy P11';
interface Out {
  ceilingId: string;
  design: { name: string; note: string; value: string }[];
}

function start() {
  const editor = new Editor(buildSample(CEILING_BARE, sequentialIds()), {
    registry: createCoreRegistry(),
    newId: sequentialIds(100000),
  });
  const compose = (p: Record<string, unknown>) => {
    const r = editor.execute('ceiling.compose', p);
    if (!r.ok) throw new Error(r.error.message);
    return { ...(r.output as unknown as Out), notes: r.notes ?? [] };
  };
  const room = (name: string) =>
    Object.values((editor.model as Model).rooms).find((r) => r.name.startsWith(name))?.id ?? '';
  return { editor, compose, room };
}

describe('ceiling.compose', () => {
  it(`${T}: nový podhled koupelny s deskou do vlhka, stínovou spárou, bodovkami a hlásičem je jeden krok`, () => {
    const { editor, compose, room } = start();
    const was = editor.model;
    const { design } = compose({
      ...{ roomId: room('Koupelna'), clearHeight: 2500, typeId: 'po2', walls: 'gap' },
      rows: [{ point: { x: -1400, y: 1000 }, count: 3 }],
      fixtures: [{ kind: 'smoke', point: { x: -1400, y: 400 } }],
    });
    expect(design.map((d) => [d.name, d.note, d.value])).toEqual([
      ['Základní výška', '', '2 500 mm'],
      ['Stínová spára', 'u všech stěn', '15 mm'],
      ['Hlásič kouře', '', '1 ks'],
      ['Bodovka', '', '3 ks'],
    ]);
    editor.undo();
    expect(editor.model).toBe(was);
  });

  it(`${T}: místnost bez oken řekne, že se kaslík u oken nepoužil`, () => {
    const { compose, room } = start();
    const { notes, design } = compose({ roomId: room('Koupelna'), clearHeight: 2500, windows: 'curtain' });
    expect(notes.join()).toMatch(/žádná stěna s oknem/);
    expect(design).toHaveLength(1);
  });

  it(`${T}: jedna stěna má jiné ukončení než ostatní a zvýšený střed má LED kolem dokola`, () => {
    const { editor, compose, room } = start();
    const roomId = room('Obývací');
    const c = editor.query('ceiling.context', { roomId });
    const walls = (c.ok ? c.data : null) as { walls: { wallId: string; facing: string }[] } | null;
    const wallId = walls?.walls.find((w) => w.facing === 'severní')?.wallId;
    const raise = { kind: 'raise', center: { x: 3600, y: 2500 }, width: 5000, depth: 3000 };
    const { design } = compose({
      ...{ roomId, clearHeight: 2500, walls: 'gap', wallEdges: [{ wallId, edge: 'ledWall' }] },
      levels: [{ ...raise, clearHeight: 2680, edge: 'led' }],
    });
    expect(design[1]).toEqual({
      name: 'Zvýšený střed',
      note: '5 000 × 3 000, LED kaslík',
      value: '2 680 mm',
    });
    expect(design.find((d) => d.name === 'LED u stěny')?.note).toBe('stěna severní');
  });

  it(`${T}: hotová úroveň si nechá id, rastr od rohu i jednu jinou stranu, změní se jen výška a poloha`, () => {
    const { editor, compose, room } = start();
    const ok = (name: string, p: Record<string, unknown>) =>
      expect(editor.execute(name, p)).toMatchObject({ ok: true });
    const drop = { kind: 'drop', center: { x: 1500, y: 1500 }, width: 1800, depth: 1200, clearHeight: 2400 };
    const { ceilingId } = compose({
      ...{ roomId: room('Obývací'), clearHeight: 2600, typeId: 'po5' },
      levels: [drop, { ...drop, kind: 'island', center: { x: 5000, y: 3000 } }],
    });
    const now = () => must(editor.model.ceilings[ceilingId]);
    const levelId = now().levels?.[0]?.id ?? '';
    ok('ceiling.updateLevel', { ceilingId, levelId, gridStart: 'corner' });
    ok('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'led', at: { x: 1500, y: 2100 } });
    const was = now();
    const read = () => {
      const r = editor.query('ceiling.context', { ceilingId });
      return (r.ok ? r.data : null) as { ceiling: { levels: Record<string, unknown>[] } };
    };
    const [first, second] = read().ceiling.levels;
    expect(first).not.toHaveProperty('edge');
    compose({ ceilingId, levels: [first, second] });
    expect(now()).toEqual(was);
    compose({ ceilingId, levels: [{ ...first, clearHeight: 2350 }] });
    expect(now().levels).toEqual([{ ...was.levels?.[0], height: { from: 'floor', value: 2350 } }]);
    compose({ ceilingId, levels: [{ id: levelId, kind: 'drop', center: { x: 1700, y: 1500 } }] });
    const l = now().levels?.[0];
    expect(l).toMatchObject({ id: levelId, gridStart: 'corner' });
    expect(l?.shape.kind === 'own' && Math.min(...l.shape.points.map((p) => p.x))).toBeCloseTo(800);
  });

  it(`${T} 3: podhled pod stropem s jinou skladbou úrovně se z ceiling.context vezme zpátky beze změny`, () => {
    const { editor, compose, room } = start();
    const drop = { kind: 'drop', center: { x: 1500, y: 1500 }, width: 1800, depth: 1200, clearHeight: 2400 };
    const { ceilingId } = compose({
      ...{ roomId: room('Obývací'), drop: 150, typeId: 'po1' },
      levels: [{ ...drop, typeId: 'po2' }],
    });
    const was = editor.model.ceilings[ceilingId];
    const r = editor.query('ceiling.context', { ceilingId });
    const read = (r.ok ? r.data : null) as { ceiling: Record<string, unknown> };
    const { typeId, clearHeight, levels } = read.ceiling;
    compose({ ceilingId, typeId, clearHeight, levels });
    expect(editor.model.ceilings[ceilingId]).toEqual(was);
  });

  it(`${T}: zařízení vedle podhledu popis odmítne, do jiné místnosti ho nedá`, () => {
    const { compose, room } = start();
    const lamp = { kind: 'pendant', point: { x: -1400, y: 1000 } };
    expect(() => compose({ roomId: room('Obývací'), fixtures: [lamp] })).toThrow(/Zařízení 1: bod leží mimo/);
  });

  it(`${T}: místnost i podhled najednou nejde a místnost s podhledem druhý nedostane`, () => {
    const { editor, compose, room } = start();
    const roomId = room('Obývací');
    const { ceilingId } = compose({ roomId });
    expect(() => compose({ roomId, ceilingId })).toThrow(/roomId, nebo ceilingId/);
    const was = editor.model;
    expect(() => compose({ roomId })).toThrow(/už podhled má/);
    expect(editor.model).toBe(was);
  });
});
