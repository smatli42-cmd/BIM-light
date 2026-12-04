// Testovací scény ke kolu 7 oprav z revize (2026-12-04): vložení ze schránky na jiném podlaží (50-1)
// a převod půdorysných kót při sloučení dvou stěn v přímce (09-2 zbytek). Vymyšlená data, jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const PASTE_STOREY_SCENE: Sample = {
  key: 'schranka-podlazi',
  title: 'Vložení ze schránky na jiném podlaží (opravy z revize, kolo 7)',
  kind: 'scena',
  date: '2026-12-04',
  description:
    '1.NP: místnost 6 × 4 m s oknem, podlahou, průvlakem a kótami; 2.NP je prázdné. Zkus: 1) Ctrl+A a Ctrl+C ' +
    'v 1.NP, v Obsahu přepni na 2.NP, Ctrl+V a klikni – stěny s oknem, místnost (číslo 2.01), deska, trám ' +
    'i kóty vzniknou ve 2.NP (dřív se kopie mimo samotné stěny objevila zpět v 1.NP). Jedno Ctrl+Z vše vrátí. ' +
    '2) V 1.NP vyber jen okno, Ctrl+C, přepni na 2.NP, Ctrl+V a klikni – hláška „Otvor se na jiné podlaží ' +
    'kopíruje jen se stěnou“ a nic se nevloží. 3) Vyber jen desku a trám, vlož je do 2.NP – leží na stejné ' +
    'výšce nad podlahou 2.NP jako v 1.NP. 4) Řez A ukáže obě podlaží nad sebou.',
  build(c) {
    const [, , bottom, left] = rect(c, 'Zdivo 300', 6000, 4000);
    if (bottom)
      c.run('opening.create', { wallId: bottom, offset: 2000, width: 1500, height: 1500, sill: 900 });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('Podlaha anhydrit 150'),
      rect: { a: vec(0, 0), b: vec(6000, 4000) },
    });
    c.run('room.create', { storeyId: c.storeyId, point: vec(3000, 2000), name: 'Pokoj' });
    const beam = { start: { x: 0, y: 2000, z: 2600 }, end: { x: 6000, y: 2000, z: 2600 } };
    c.run('beam.create', { storeyId: c.storeyId, role: 'purlin', ...beam });
    if (bottom)
      c.run('dimension.create', { kind: 'length', ref: { wallId: bottom, face: 'ref' }, viewId: c.viewId });
    if (left)
      c.run('dimension.create', { kind: 'length', ref: { wallId: left, face: 'ref' }, viewId: c.viewId });
    c.run('storey.insert', { storeyId: c.storeyId, where: 'above' });
    c.run('section.create', { start: vec(3000, -1500), end: vec(3000, 5500) });
  },
};

export const MERGE_DIMS_SCENE: Sample = {
  key: 'slouceni-koty',
  title: 'Kóty při sloučení dvou stěn (opravy z revize, kolo 7)',
  kind: 'scena',
  date: '2026-12-04',
  description:
    'Dolní stěna místnosti 8 × 4 m je rozdělená v x = 3000 na dvě části, v každé je okno. Kóty: řetěz ' +
    'přes okna, celková délka 8600, příčná kóta 4000 vpravo a dole dvě kóty od oken k uzlu (1000 a 2500). ' +
    'Zkus: vyber levou část dolní stěny, klikni na její uzel v x = 3000 a v paletě zvol Smazat uzel. ' +
    'Stěna je jedna a všechny kóty zůstaly tam, kde byly; dvě kóty k uzlu se spojily v jednu (3500), ' +
    'protože čelo v uzlu zaniklo. Dřív zmizely všechny kóty, které se dotýkaly druhé části stěny. ' +
    'Jedno Ctrl+Z vrátí obě stěny i kóty.',
  build(c) {
    const [top, , bottom] = rect(c, 'Zdivo 300', 8000, 4000);
    if (!top || !bottom) return;
    const wall = c.model.elements[bottom];
    const reversed = wall?.category === 'wall' && wall.path.start.x > wall.path.end.x;
    const window1 = { wallId: bottom, width: 1000, height: 1500, sill: 900 };
    const [w1, w2] = [1000, 5500].map((x) => {
      const offset = reversed ? 8000 - x - window1.width : x;
      return c.run('opening.create', { ...window1, offset })[0];
    });
    c.run('dimension.wholeWall', { wallId: bottom, viewId: c.viewId });
    const [piece] = c.run('wall.split', { wallId: bottom, point: vec(3000, 0) });
    if (!piece || !w1 || !w2) return;
    const refs = [
      { wallId: c.model.openings[w2]?.hostId, face: 'ref' },
      { wallId: top, face: 'ref' },
    ];
    const [cross] = c.run('dimension.create', { kind: 'linear', refs, viewId: c.viewId });
    if (cross) c.run('dimension.place', { dimensionIds: [cross], point: vec(7000, 2000) });
    // Dvě kóty od oken k uzlu (čelo každé části v uzlu): po sloučení se spojí v jednu.
    const host = (id: string) => c.model.openings[id]?.hostId ?? '';
    const nodeEnd = (id: string) => {
      const w = c.model.elements[id];
      return w?.category === 'wall' && Math.abs(w.path.start.x - 3000) < 1 ? 'start' : 'end';
    };
    const toNode = (openingId: string, edge: 'start' | 'end') => [
      { wallId: host(openingId), openingId, face: edge },
      { wallId: host(openingId), face: nodeEnd(host(openingId)) },
    ];
    const items = [toNode(w1, reversed ? 'start' : 'end'), toNode(w2, reversed ? 'end' : 'start')];
    c.run('dimension.createSet', {
      viewId: c.viewId,
      items: items.map((r) => ({ kind: 'linear', refs: r })),
      point: vec(3000, -2000),
    });
  },
};
