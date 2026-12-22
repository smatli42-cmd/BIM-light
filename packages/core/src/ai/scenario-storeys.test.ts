// AI scénář: správa podlaží (připomínka uživatele 2026-12-01) – jen JSON voláními nástrojů, stejný výsledek
// jako okno Nastavení podlaží: vložit nad / pod, přejmenovat, duplikovat s prvky, smazat, seznam s Bpv.
import { describe, expect, it } from 'vitest';
import { must, room, start, type WallRow } from './scenario-helpers.ts';

interface Row {
  id: string;
  number: number;
  name: string;
  autoName: boolean;
  elevation: number;
  height: number;
  elevationBpv: number;
  elements: number;
  viewId: string | null;
}

describe('AI scénář: správa podlaží', () => {
  it('správa podlaží 1–5: vložit 1.PP a 2.NP, přejmenovat, seznam s Bpv, smazat', () => {
    const c = start();
    c.ai.call('project.setGeoreference', {
      sjtskY: 740000,
      sjtskX: 1040000,
      rotationDeg: 0,
      elevationBpv: 245.5,
    });
    const list = () => c.ai.call<Row[]>('storey.list');
    expect(list().map((r) => r.name)).toEqual(['1.NP']);
    const [pp] = c.ai.call<string[]>('storey.insert', { storeyId: c.storeyId, where: 'below', height: 2700 });
    const [np2] = c.ai.call<string[]>('storey.insert', { storeyId: c.storeyId, where: 'above' });
    expect(list().map((r) => [r.number, r.name, r.elevation])).toEqual([
      [-1, '1.PP', -2700],
      [1, '1.NP', 0],
      [2, '2.NP', 3000],
    ]);
    expect(must(list().find((r) => r.id === pp)).elevationBpv).toBe(242.8);
    expect(must(list().find((r) => r.id === np2)).viewId).toBeTruthy();
    c.ai.call('storey.update', { storeyId: np2, name: 'Podkroví' });
    expect(must(list().find((r) => r.id === np2))).toMatchObject({ name: 'Podkroví', autoName: false });
    c.ai.call('storey.delete', { storeyId: pp });
    expect(list().map((r) => r.name)).toEqual(['1.NP', 'Podkroví']);
    // Řez: úrovně podlaží jako čáry (Revit Levels); tažení v řezu = storey.update elevation.
    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: 0, y: -2000 },
      end: { x: 0, y: 5000 },
    });
    type Level = { storeyId: string; z: number; name: string; value: string; x0: number; x1: number };
    const levels = () => c.ai.call<Level[]>('section.storeyLevels', { sectionId: sec });
    expect(levels().map((l) => [l.storeyId, l.z])).toEqual([
      [c.storeyId, 0],
      [np2, 3000],
    ]);
    c.ai.call('storey.update', { storeyId: np2, elevation: 3200 });
    expect(must(list().find((r) => r.id === np2)).elevation).toBe(3200);
    // Úrovně 2026-12-19: modré značky s názvem a výškou; konec čáry jde posunout do strany jen v tomto pohledu.
    expect(must(levels()[1])).toMatchObject({ value: '+3,200' });
    c.ai.call('section.setStoreyLevelExtent', { sectionId: sec, storeyId: np2, end: 'left', x: -500 });
    expect(must(levels()[1]).x0).toBe(-500);
  });

  it('Rozhodl Code 24 (vikýř): nová úroveň podlaží, stěny zůstanou ve skutečné výšce (keepElements)', () => {
    const c = start();
    room(c);
    c.ai.call('storey.update', { storeyId: c.storeyId, elevation: 500, keepElements: true });
    expect(must(c.ai.call<Row[]>('storey.list')[0]).elevation).toBe(500);
    const offsets = Object.values(c.ai.model().elements).map((e) => 'height' in e && e.height.baseOffset);
    expect(offsets).toEqual([-500, -500, -500, -500]);
  });

  it('správa podlaží 6: duplikovat 1.NP s místností – kopie stěn na novém 2.NP, staré 2.NP je 3.NP', () => {
    const c = start();
    room(c);
    const [old2] = c.ai.call<string[]>('storey.insert', { storeyId: c.storeyId, where: 'above' });
    const [dup] = c.ai.call<string[]>('storey.duplicate', { storeyId: c.storeyId });
    const rows = c.ai.call<Row[]>('storey.list');
    expect(rows.map((r) => [r.name, r.elevation])).toEqual([
      ['1.NP', 0],
      ['2.NP', 3000],
      ['3.NP', 6000],
    ]);
    expect(must(rows.find((r) => r.id === old2)).name).toBe('3.NP');
    const copies = c.ai.call<WallRow[]>('wall.list', { storeyId: dup });
    expect(copies).toHaveLength(4);
    expect(copies.map((w) => w.length).sort()).toEqual(
      c.ai
        .call<WallRow[]>('wall.list', { storeyId: c.storeyId })
        .map((w) => w.length)
        .sort(),
    );
    // Kopie jsou napojené mezi sebou (rohy), ne na originál.
    expect(copies.every((w) => w.connections.length === 2)).toBe(true);
  });
});
