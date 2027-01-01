// Testovací scéna – rovný podhled vikýře (docs/navrh-podkrovi-detaily.md 4): dva stejné vikýře s mírami z návrhu, vlevo
// světlá výška 2 500 s čelem vzadu, vpravo 2 690 až k šikmině. Jen příkazy z registru, vymyšlený dům.
import { vec } from '../geometry/index.ts';
import { twoDormers } from './scenes-okap-vikyre.ts';
import type { Sample } from './types.ts';

export const DORMER_CEILING_SCENE: Sample = {
  key: 'podhled-vikyre',
  title: 'Rovný podhled ve vikýři – vlevo s čelem vzadu, vpravo až k šikmině',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Dva stejné vikýře: vlevo světlá výška 2 500, vpravo 2 690. Zkus: 1) Obsah → Řezy → Řez levým vikýřem: podhled je ' +
    'hluboký 1 851 a vzadu má čelo 161. 2) Vyber čelo vikýře → info box › Vikýř › Světlá výška: 2 750 program odmítne a ' +
    'napíše nejvyšší možnou. 3) Podhled přes celou místnost se světlou výškou 2 500: s levým vikýřem je to jedna plocha. ' +
    '4) Posuň vikýř, podhled jde s ním.',
  build(c) {
    twoDormers(c, [{ flatCeiling: true }, { flatCeiling: true, clearHeight: 2690 }], 1200);
    c.run('room.create', { storeyId: c.storeyId, point: vec(7000, 6000), name: 'Podkroví' });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const cut = (x: number, name: string) =>
      c.run('section.create', { start: vec(x, -2000), end: vec(x, 6000), styleId, name });
    cut(3500, 'Řez levým vikýřem');
    cut(10500, 'Řez pravým vikýřem');
  },
};
