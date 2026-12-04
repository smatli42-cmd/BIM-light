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
