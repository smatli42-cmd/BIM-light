// Položka kresby značky typu stěny v půdorysu (NZ6): obsah, tvar a velikost má typ popisky (label/), styl čáru, barvu
// a jestli se kreslí. V řezu a pohledu je to položka `wall.sectionTag` (wall/draw-items.ts).
import { sameIn, type DrawItem } from '../style/items/types.ts';

export const TAG_ITEMS = [
  {
    key: 'tag.wall',
    kind: 'tag',
    group: 'Popisky',
    label: 'Značka typu stěny',
    description: 'Půdorys: popiska typu stěny. Obsah, tvar a velikost písma má typ popisky.',
    views: ['plan'],
    line: 'projection',
    defaults: sameIn({ visible: true }),
  },
] as const satisfies readonly DrawItem[];
