// Řádky tabulky základu 7 – prvky v hostitelích a v prostoru podlaží: otvor ve stěně, otvor v desce,
// místnost, elektro prvek a skupina prvků. Sloupce popisuje kind-types.ts.
import { PLAIN_RULES, type CrossRules } from './kind-types.ts';

export const HOSTED_KINDS = {
  /** Otvor ve stěně (základ 19, i okno a dveře): patří své stěně – jde, skrývá se a zaniká s ní. */
  opening: {
    ...PLAIN_RULES,
    part: 'openings',
    category: 'opening',
    home: 'storey',
    selectionKey: 'openingIds',
    groupMember: 'opening',
    viewHide: 'host',
    dimensionFaces: ['start', 'end', 'axis'],
    lockable: true,
    snaps: ['endpoint', 'midpoint'],
    onDelete: ['dimensions'],
  },
  /** Otvor v desce nebo střeše (D3): svislý řez více hostiteli; bez hostitele zaniká. */
  slabOpening: {
    ...PLAIN_RULES,
    part: 'slabOpenings',
    category: 'opening',
    home: 'storey',
    selectionKey: 'slabOpeningIds',
    groupMember: 'slabOpening',
    viewHide: 'host',
    snaps: ['endpoint', 'midpoint'],
  },
  /**
   * Vpusť ploché střechy (plocha-strecha P1): bod v desce, jde s deskou a zaniká s ní. Vybírá se klikem na značku
   * nebo přes desku (sekce Spád v info boxu); sama se posouvá jen uvnitř desky.
   */
  drain: {
    ...PLAIN_RULES,
    part: 'drains',
    category: 'slab',
    home: 'storey',
    selectionKey: 'drainIds',
    viewHide: 'host',
  },
  /** Místnost (prvky stavby 9): obrys se počítá ze stěn, posouvá se jen razítko; maže se sama. */
  room: {
    ...PLAIN_RULES,
    part: 'rooms',
    category: 'room',
    home: 'storey',
    selectionKey: 'roomIds',
    groupMember: 'room',
    viewHide: 'self',
    movable: false,
  },
  /**
   * Elektro prvek (koncepce 3): na líci stěny jde se stěnou a zaniká s ní (follow.ts), na stropě stojí
   * v bodě; posun a smazání příkazem. Jádro ho umí vybrat rámečkem, nástroj výběru v rozhraní přijde.
   */
  electro: {
    ...PLAIN_RULES,
    part: 'electroElements',
    category: 'electrical',
    home: 'storey',
    typePart: 'electroTypes',
    selectionKey: 'electroIds',
    groupMember: 'electro',
    viewHide: 'self',
    snaps: ['center'],
  },
  /** Skupina (IfcGroup): instance typu skupiny na podlaží; vybírá, posouvá a skrývá se přes své členy. */
  group: {
    ...PLAIN_RULES,
    part: 'groups',
    category: null,
    home: 'storey',
    typePart: 'groupTypes',
    groupMember: 'group',
    viewHide: 'never',
    selectable: false,
  },
} as const satisfies Record<string, CrossRules>;
