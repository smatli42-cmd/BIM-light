// Testovací scéna – čára nad rovinou řezu (rozhodnutí uživatele 2026-12-06, U1): vše nad rovinou řezu je
// v půdorysu čerchované se dvěma tečkami (typ 05, ISO 128-2; opraveno 2026-12-06, zdroj skripta ČVUT FA), osy
// mají jednu tečku (typ 04), skryté hrany pod řezem zůstávají čárkované. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect } from './scene-helpers.ts';

export const ABOVE_CUT_SCENE: Sample = {
  key: 'cara-nad-rezem',
  title: 'Čára nad rovinou řezu – dvě tečky',
  kind: 'scena',
  date: '2026-12-06',
  description:
    'Dům 8 × 6 m, rovina řezu 1 100 mm. Dvojčerchovaně (dvě tečky) jsou všechny prvky nad řezem: strop 2 900 mm s otvorem, ' +
    'trám pod stropem (osa 2 500), nadsvětlík s parapetem 2 200 v jižní stěně a stěnový pilíř s dolní hranou ' +
    'nad řezem. Plně jsou prvky pod řezem (trám ve výšce 300, okno s parapetem 900); čárkovaně zůstává otvor ' +
    'pod řezem. Zkus: změň rovinu řezu (Zobrazení ⋯ › Rovina řezu) – prvky se přepínají mezi plnou a ' +
    'dvojčerchovanou čárou; v Zobrazení ⋯ je tabulka typů čar.',
  build(c) {
    const ids = rect(c, 'Zdivo 300', 8000, 6000);
    c.run('element.setGraphicOverride', { elementIds: ids, effect: { refLine: true } });
    const south = ids.find((id) => {
      const w = c.model.elements[id];
      return w?.category === 'wall' && Math.abs(w.path.start.y) < 1 && Math.abs(w.path.end.y) < 1;
    });
    if (south) {
      c.run('window.place', { wallId: south, template: 'okno-1k', center: vec(2000, 0), sill: 900 });
      c.run('window.place', { wallId: south, template: 'okno-kulate', center: vec(6000, 0), sill: 2200 });
    }
    const pillar = c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(3500, 2000),
      b: vec(4100, 2600),
      status: 'new',
    });
    c.run('wall.setHeight', {
      wallIds: pillar,
      height: { baseOffset: 1500, top: { kind: 'height', value: 1000 } },
    });
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
      topOffset: 2900,
    });
    c.run('slabOpening.create', { storeyId: c.storeyId, rect: { a: vec(1000, 1500), b: vec(3000, 3000) } });
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'purlin',
      start: { x: 500, y: 4500, z: 2500 },
      end: { x: 7500, y: 4500, z: 2500 },
    });
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'collar',
      start: { x: 500, y: 5000, z: 300 },
      end: { x: 7500, y: 5000, z: 300 },
    });
  },
};
