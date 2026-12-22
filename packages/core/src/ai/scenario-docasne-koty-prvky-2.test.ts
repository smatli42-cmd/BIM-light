// AI scénář: přesná poloha vpusti, svítidla, zásuvky, střešního okna, vikýře a zábradlí přes dočasné kóty (pokyn
// uživatele 2026-12-22) jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Dims {
  dims: { side: string; value: number; other: { kind: string; id: string } }[];
  effects: string[];
}

function scene() {
  const c = start();
  const run = (name: string, p: object) => must(c.ai.call<string[]>(name, p)[0]);
  const get = (elementId: string) => c.ai.call<Dims>('element.tempDimensions', { elementId });
  const side = (id: string, s: string) => must(get(id).dims.find((d) => d.side === s));
  const set = (elementId: string, s: string, value: number) =>
    c.ai.call('element.setDistance', { elementId, side: s, value });
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  return { c, run, get, side, set, rect, storeyId: c.storeyId };
}

describe('AI scénář: dočasné kóty dalších prvků', () => {
  it('AI zjistí odstupy a posune svítidlo, zásuvku a volné zábradlí', () => {
    const { c, run, side, set, storeyId } = scene();
    const walls = room(c);
    const types = c.ai.call<{ id: string; name: string }[]>('electroType.list');
    const type = (name: string) => must(types.find((t) => t.name.startsWith(name))).id;
    const lamp = run('electro.create', {
      typeId: type('Svítidlo stropní'),
      storeyId,
      point: { x: 1500, y: 1500 },
    });
    expect(side(lamp, 'left')).toMatchObject({ value: 1500, other: { kind: 'wall', id: walls[0] } });
    set(lamp, 'left', 1800);
    expect(side(lamp, 'left').value).toBe(1800);
    const socket = run('electro.create', { typeId: type('Zásuvka'), wallId: walls[0], offset: 1000 });
    const before = side(socket, 'left').value;
    set(socket, 'left', 600);
    expect(side(socket, 'left').value).toBe(600);
    expect(before).not.toBe(600);
    expect(c.ai.raw('element.setDistance', { elementId: socket, side: 'front', value: 100 }).ok).toBe(false);
    const points = [
      { x: 1000, y: 500 },
      { x: 1000, y: 2500 },
    ];
    const railing = run('railing.create', { storeyId, segments: [{ kind: 'free', points }] });
    set(railing, 'left', 850);
    expect(side(railing, 'left')).toMatchObject({ value: 850, other: { id: walls[0] } });
  });

  it('AI posune vpusť, střešní okno i vikýř; stejný výsledek jako klik na číslo', () => {
    const { c, run, get, side, set, rect, storeyId } = scene();
    const slabTypeId = must(c.ai.call<{ id: string }[]>('slabType.list')[0]).id;
    const slabId = run('slab.create', {
      storeyId,
      typeId: slabTypeId,
      rect: { a: { x: 20000, y: 0 }, b: { x: 28000, y: 6000 } },
      slabFunction: 'roof',
    });
    const drain = run('drain.place', { slabId, points: [{ x: 23000, y: 3000 }] });
    set(drain, 'left', 2500);
    expect(side(drain, 'left')).toMatchObject({ value: 2500, other: { kind: 'slab', id: slabId } });
    expect(side(drain, 'right').value).toBe(5500);
    const typeId = must(c.ai.call<{ id: string }[]>('roofType.list')[0]).id;
    const roofId = run('roof.create', { storeyId, typeId, rect, shape: 'gable', slope: 45, refOffset: 800 });
    const window = run('roofWindow.place', {
      point: { x: 2500, y: 1500 },
      template: 'stresni-kyvne-78x118',
      sill: 1500,
    });
    set(window, 'front', 1200);
    expect(side(window, 'front')).toMatchObject({ value: 1200, other: { kind: 'roof', id: roofId } });
    const dormer = run('dormer.create', { roofId, point: { x: 7000, y: 1200 } });
    set(dormer, 'right', 1000);
    expect(side(dormer, 'right').value).toBe(1000);
    expect(get(dormer).dims.map((d) => d.side)).toEqual(['left', 'right']);
  });
});
