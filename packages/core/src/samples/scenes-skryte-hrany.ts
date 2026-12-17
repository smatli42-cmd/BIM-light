// Testovací scéna volby Skryté hrany (style/items/hidden-edges.ts, přepínač ?flags=skryte-hrany): podkrovní
// pokoj se skříní A14 (dvířka před policemi) a šatní skříní A12 pod šikminou z N1 a pohled na čela obou skříní,
// ve kterém je za dvířky hodně čárkovaných polic. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { CABINET_SCENE } from './scenes-nabytek.ts';
import type { Sample } from './types.ts';

export const HIDDEN_EDGES_SCENE: Sample = {
  key: 'skryte-hrany',
  title: 'Skryté hrany – kreslit čárkovaně, nebo nekreslit (pohled, řez, editor skříně)',
  kind: 'scena',
  date: '2026-12-17',
  description:
    'Podkrovní pokoj se skříní A14 (dvířka před dvěma policemi) a šatní skříní A12 (čtyři police za dvířky). ' +
    'Zkus: Obsah › Řezy › Pohled A12 a Pohled A14 – police za dvířky jsou čárkovaně. Zobrazení ⋯ › Nastavení ' +
    'zobrazení… › v liště nahoře Skryté hrany: Nekreslit – čárkované police zmizí ve všech stylech, viditelné ' +
    'hrany zůstanou; Ctrl+Z vrátí. Dvojklik na skříň otevře editor – pohled na čelo se řídí stejnou volbou. ' +
    'Ve skupině Nábytek / Řezy a pohledy jde položky upravit jednotlivě (přepínač pak ukáže „různě“).',
  build(c) {
    CABINET_SCENE.build(c);
    // Pohled na čelo šatní skříně A12 (u dolní zdi, díváme se ke zdi).
    c.run('section.create', {
      start: vec(1800, 1800),
      end: vec(4200, 1800),
      direction: 'right',
      kind: 'elevation',
      name: 'Pohled A12',
    });
  },
};
