// Testovací scéna „koupelna 3 × 2 m“ (docs/navrh-zarizovaci-predmety.md kap. 5, etapa Z1): předměty ke stěně s mírou
// na osu. Horní stěna je volná k vyzkoušení, vlevo stojí starší volný kus. Vymyšlené rozměry.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const BATHROOM_AXIS_SCENE: Sample = {
  key: 'koupelna-osa',
  title: 'Koupelna 3 × 2 m – zařizovací předměty ke stěně s mírou na osu',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Místnost 3 000 × 2 000 s dveřmi 700, radiátorem na pravé stěně a starším volným WC vlevo. Zkus (adresa s ' +
    '?flags=zarizovaci-predmety): ikona Zařizovací předměty › WC, najeď k horní stěně, napiš 450 a Enter; pak ' +
    'Umyvadlo vedle něj, 600 a Enter (měří se od osy WC). Tab měří z druhé strany, Mezerník otočí, Alt vloží volně, ' +
    'Shift nechá předmět v ruce. Klikni na vložený kus: míru na osu přepíšeš v kótě i v panelu, posuň stěnu a jde ' +
    's ní. Klikni na WC vlevo › Uchytit ke stěně.',
  build(c) {
    const { storeyId } = c;
    // Vnitřní líce stěn (Zdivo 300) jsou v 0 a 3 000 × 2 000.
    const [bottom] = c.run('wall.chain', {
      ...{ storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(-300, -300), vec(3300, -300), vec(3300, 2300), vec(-300, 2300)],
    });
    const [typeId = ''] = c.run('windowType.create', { template: 'dvere-1k', name: 'Dveře 70/197' });
    c.run('windowType.update', { typeId, width: 700, height: 1970 });
    c.run('window.place', { wallId: bottom, typeId, center: vec(2100, 0) });
    const right = wallNear(c.model, storeyId, vec(3000, 1000), 500);
    if (!right) throw new Error('Scéna koupelna-osa: chybí pravá stěna');
    c.run('item.place', {
      ...{ template: 'radiator', params: { width: 600 } },
      ...{ point: vec(3000, 1000), along: { wall: right.id, from: 'left', axis: 1000 } },
    });
    // Starší kus: 100 mm od levé stěny, volně jako před etapou Z1.
    c.run('item.place', { template: 'wc', storeyId, point: vec(100, 500), rotation: 90 });
    c.run('room.create', { storeyId, point: vec(1500, 1000), name: 'Koupelna' });
  },
};
