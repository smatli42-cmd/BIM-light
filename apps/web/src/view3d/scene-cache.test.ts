// Přírůstková 3D scéna: změna jednoho prvku přestaví jen jeho a jeho závislé (počítají se objekty, ne čas) a výsledek
// po sérii změn je stejný jako scéna postavená od nuly.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  buildSample,
  createCoreRegistry,
  Editor,
  findSample,
  itemsOfKind,
  sequentialIds,
  type Id,
  type Model,
} from '@bim-light/core';
import { kindsScene } from '../../../../packages/core/src/testing/kinds-scene.ts';
import { bigModel } from '../testing/big-model.ts';
import { firstView3d, freshList, scene3d } from '../testing/scene-3d.ts';
import { rebuiltOwners } from '../testing/scene-snapshot.ts';

const editorOf = (m: Model) => new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
const run = (e: Editor, name: string, params: unknown) => {
  const r = e.execute(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
};
const sample = (key: string): Model => {
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};
const idOf = (m: Model, kind: Parameters<typeof itemsOfKind>[1], n = 0) => itemsOfKind(m, kind)[n]?.id as Id;

describe('fronta 55-1: změna jednoho prvku přestaví jen jeho a jeho závislé', () => {
  let base: Model;
  beforeAll(() => void (base = bigModel({ nx: 3, ny: 2, storeys: 2 }).model));

  /** Prvky, kterým grafická karta po změně dostala nové objekty. */
  function rebuilt(change: (e: Editor) => void, type?: string): string[] {
    const e = editorOf(base);
    const s = scene3d();
    s.show(e.model);
    const before = s.drawn();
    change(e);
    s.show(e.model);
    expect(s.list()).toEqual(freshList(e.model));
    const now = s.drawn();
    return rebuiltOwners(before, type ? now.filter((o) => o.type === type) : now);
  }

  it('posun židle = jen židle', () => {
    const id = idOf(base, 'item');
    const own = rebuilt((e) => run(e, 'selection.move', { itemIds: [id], vector: { x: 50, y: 0 } }));
    expect(own).toEqual([id]);
  });

  it('posun skříně = jen skříň', () => {
    const id = idOf(base, 'cabinet');
    const own = rebuilt((e) => run(e, 'selection.move', { cabinetIds: [id], vector: { x: 50, y: 0 } }));
    expect(own).toEqual([id]);
  });

  it('posun otvoru = jen jeho stěna', () => {
    const o = Object.values(base.openings).find((x) => x.sill > 0);
    if (!o) throw new Error('chybí otvor');
    const own = rebuilt((e) => run(e, 'opening.move', { openingIds: [o.id], distance: 100 }));
    expect(own).toEqual([o.hostId]);
  });

  it('výměna okna = okno a jeho stěna, jiná okna zůstanou', () => {
    const e = editorOf(kindsScene().model);
    const wallId = idOf(e.model, 'wall', 1);
    run(e, 'window.place', { wallId, template: 'okno-2k', offset: 1500 });
    run(e, 'window.place', { wallId: idOf(e.model, 'wall', 2), template: 'okno-2k', offset: 1500 });
    const o = Object.values(e.model.openings).find((x) => x.hostId === wallId);
    const s = scene3d();
    s.show(e.model);
    const before = s.drawn();
    run(e, 'opening.move', { openingIds: [o?.id], distance: 100 });
    s.show(e.model);
    expect(rebuiltOwners(before, s.drawn())).toEqual([o?.id, wallId].sort());
  });

  it('posun příčky nesahá na druhé podlaží, nábytek ani vzdálené stěny', () => {
    const wall = itemsOfKind(base, 'wall').filter((w) => w.record.storeyId === idOfStorey(base))[5];
    if (!wall) throw new Error('chybí stěna');
    const move = (e: Editor) => run(e, 'selection.move', { wallIds: [wall.id], vector: { x: 40, y: 40 } });
    const own = rebuilt(move);
    const meshes = rebuilt(move, 'Mesh');
    const kinds = new Set<string | undefined>(
      own.map((id) => (base.openings[id] ? 'opening' : base.elements[id]?.category)),
    );
    expect(own).toContain(wall.id);
    expect(kinds.has('furniture') || kinds.has(undefined)).toBe(false);
    // Stěny nad ní dostanou nejvýš nové hrany (hrana schovaná ve stěně pod nimi), těleso zůstane.
    expect(
      meshes.filter((id) => (base.elements[id] ?? wall.record).storeyId !== wall.record.storeyId),
    ).toEqual([]);
    expect(meshes.length).toBeLessThan(10);
  });

  it('fronta PS1209-2: nová stěna jinde nepřestaví schodiště ani zábradlí (hrany 3D se nepočítají znovu)', () => {
    const e = editorOf(sample('schodiste-zabihave'));
    const [stair] = Object.keys(e.model.stairs);
    run(e, 'railing.createOnStair', { stairId: stair, side: 'left' });
    const storeyId = idOfStorey(e.model);
    const typeId = Object.keys(e.model.wallTypes)[0];
    const s = scene3d();
    const edges = () =>
      s
        .show(e.model)
        .raw.filter((x) => e.model.stairs[x.elementId] || e.model.railings[x.elementId])
        .map((x) => x.edges);
    const before = edges();
    expect(before.length).toBeGreaterThan(2);
    const points = [
      { x: -9000, y: -9000 },
      { x: -6000, y: -9000 },
    ];
    run(e, 'wall.chain', { storeyId, typeId, points });
    const after = edges();
    expect(after).toHaveLength(before.length);
    after.forEach((x, i) => expect(x).toBe(before[i]));
  });

  it('přejmenování, místnost a pohled půdorysu nepřestaví nic', () => {
    const room = Object.keys(base.rooms)[0];
    expect(rebuilt((e) => run(e, 'room.update', { roomId: room, name: 'Pokoj' }))).toEqual([]);
    const viewId = Object.keys(base.views)[0];
    expect(rebuilt((e) => run(e, 'view.setScale', { viewId, scale: 100 }))).toEqual([]);
  });
});

const idOfStorey = (m: Model) => Object.keys(m.storeys)[0];

/** Změny modelu a pohledu, které šíří vliv na sousedy; druh, který ukázka nemá, se přeskočí. */
function edits(e: Editor): (readonly [string, unknown])[] {
  const m = e.model;
  const viewId = firstView3d(m).id;
  const move = (key: string, id: Id | undefined) =>
    ['selection.move', { [key]: [id], vector: { x: 130, y: 70 } }] as const;
  const box = { min: { x: 500, y: 500, z: -500 }, max: { x: 5000, y: 4000, z: 2200 } };
  const plane = { origin: { x: 2000, y: 2100, z: 1300 }, normal: { x: 0, y: 1, z: 0 } };
  const wall = idOf(m, 'wall');
  return [
    move('wallIds', idOf(m, 'wall', 1)),
    ['wall.setProperties', { wallIds: [wall], status: 'demolished' }],
    move('openingIds', idOf(m, 'opening')),
    ['selection.delete', { openingIds: [idOf(m, 'opening')] }],
    move('slabIds', idOf(m, 'slab')),
    move('slabOpeningIds', idOf(m, 'slabOpening')),
    move('roofIds', idOf(m, 'roof')),
    move('beamIds', idOf(m, 'beam')),
    move('stairIds', idOf(m, 'stair')),
    move('cabinetIds', idOf(m, 'cabinet')),
    ['view3d.setSectionBox', { viewId, sectionBox: box }],
    move('wallIds', wall),
    ['view3d.setCutPlane', { viewId, plane }],
    ['view3d.setSectionBox', { viewId, sectionBox: null }],
    ['view3d.setCutPlane', { viewId, plane: null }],
    ['view.hideElements', { viewId, elementIds: [wall] }],
    ['material.update', { materialId: Object.keys(m.materials)[1], color: '#ab12cd' }],
    ['storey.update', { storeyId: idOfStorey(m), height: 3150 }],
    ['selection.delete', { wallIds: [idOf(m, 'wall', 2)] }],
    ['selection.delete', { itemIds: [idOf(m, 'item')] }],
  ];
}

describe('fronta 55-1: po sérii změn, Zpět a Znovu je scéna jako od nuly', () => {
  const scenes: [string, () => Model][] = [
    ['od každého druhu kus', () => kindsScene().model],
    ['povrchove-srafy', () => sample('povrchove-srafy')],
    ['povrchy', () => sample('povrchy')],
    ['skryti-pohled', () => sample('skryti-pohled')],
  ];
  it.each(scenes)('%s', (_, model) => {
    const e = editorOf(model());
    const s = scene3d();
    s.show(e.model);
    const states: (readonly [Model, string[]])[] = [];
    for (const [name, params] of edits(e)) {
      const before = e.model;
      if (!e.execute(name, params).ok || e.model === before) continue;
      s.show(e.model);
      states.push([e.model, freshList(e.model)]);
      expect(s.list(), name).toEqual(states.at(-1)?.[1]);
    }
    expect(states.length).toBeGreaterThan(8);
    for (let i = states.length - 2; i >= 0; i--) {
      e.undo();
      s.show(e.model);
      expect(s.list(), `Zpět ${i}`).toEqual(states[i]?.[1]);
    }
    e.redo();
    s.show(e.model);
    expect(s.list(), 'Znovu').toEqual(states[1]?.[1]);
  });

  it('úprava skupiny a zobrazení skrytých: zapnout, změnit, vypnout', () => {
    const e = editorOf(kindsScene().model);
    const s = scene3d();
    const more = [
      { edited: new Set([idOf(e.model, 'wall')]) },
      { reveal: { hidden: '#d62828', ghost: '#b4b4b4' } },
      { openCabinets: true },
      {},
    ];
    for (const m of more) {
      s.show(e.model, m);
      run(e, 'selection.move', { wallIds: [idOf(e.model, 'wall', 1)], vector: { x: 10, y: 10 } });
      s.show(e.model, m);
      expect(s.list()).toEqual(freshList(e.model, m));
    }
  });
});

describe('fronta 56-1: skrytý prvek nezahodí spočítané', () => {
  it('se skrytou stěnou posun židle přestaví jen židli', () => {
    const e = editorOf(kindsScene().model);
    const viewId = firstView3d(e.model).id;
    run(e, 'view.hideElements', { viewId, elementIds: [idOf(e.model, 'wall')] });
    const s = scene3d();
    s.show(e.model);
    const before = s.drawn();
    const id = idOf(e.model, 'item');
    run(e, 'selection.move', { itemIds: [id], vector: { x: 50, y: 0 } });
    s.show(e.model);
    expect(rebuiltOwners(before, s.drawn())).toEqual([id]);
  });
});
