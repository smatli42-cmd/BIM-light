// Testovací scéna k připomínce uživatele 2026-11-30 (Tab a karta prvku): prvky nad sebou v půdorysu –
// místnost na podlahové desce, trám v desce, stěny kolem. Karta prvku ukazuje vždy kandidáta Tabu.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const TAB_CARD_SCENE: Sample = {
  key: 'tab-karta',
  title: 'Tab a karta prvku – místnost, deska pod ní, trám v desce',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Místnost na podlahové desce, v desce trám, kolem stěny. Zkus: 1) Podrž myš uprostřed místnosti – po ½ s ' +
    'karta „Místnost“. 2) Stiskni Tab – karta se hned přepne na desku pod místností, dole „2 / 2 – Tab další“; ' +
    'Shift+Tab zpět. 3) Klikni – vybere se deska, karta zůstane na ní. 4) Nad trámem Tab projde trám → ' +
    'místnost → desku (1 / 3, 2 / 3, 3 / 3). 5) Pohyb myší mimo prvek Tab zruší. Stejně v řezu a ve 3D.',
  build(c) {
    const storeyId = c.storeyId;
    rect(c, 'Zdivo 300', 6000, 4000);
    const [roomId] = c.run('room.create', { storeyId, point: vec(3000, 2000), name: 'Pokoj' });
    c.run('slab.create', { storeyId, typeId: c.slabType('Podlaha anhydrit 150'), roomId });
    c.run('beam.create', {
      storeyId,
      role: 'beam',
      start: { x: 300, y: 3000, z: -75 },
      end: { x: 5700, y: 3000, z: -75 },
      vAlign: 'center',
    });
  },
};
