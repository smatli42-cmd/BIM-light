// Testovací scéna – směr u dlouhých hran (standard ručního kreslení 2.2; ?flags=smer-u-kurzoru): stropní deska
// s hranou 13,4 m jako ve zkoušce domu s podkrovím 2026-12-31 a pod ní volné místo na dlouhou stěnu. Míry vymyšlené.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const LONG_EDGE_SCENE: Sample = {
  key: 'dlouha-hrana',
  title: 'Směr u dlouhých hran: roh desky 13,4 m jde posunout o málo',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Otevři s ?flags=smer-u-kurzoru. Zkus: 1) Klikni na desku a táhni její pravý dolní roh o kousek dolů nebo nahoru – ' +
    'zůstane, kde ho pustíš; bez přepínače se vrátí. 2) Dovez roh zpátky do původní výšky – hrana se ' +
    'zase srovná vodorovně. 3) Nástrojem Stěna nakresli pod deskou dlouhou vodorovnou stěnu: drží rovně, když je ' +
    'kurzor blízko vodorovné. 4) Shift drží 0° / 90°, Alt přitahování vypne.',
  build(c) {
    const typeId = Object.values(c.model.slabTypes)[0]?.id ?? '';
    c.run('slab.create', {
      ...{ storeyId: c.storeyId, typeId, topOffset: 0 },
      outline: [vec(0, 0), vec(13400, 0), vec(13400, 6000), vec(0, 6000)],
    });
  },
};
