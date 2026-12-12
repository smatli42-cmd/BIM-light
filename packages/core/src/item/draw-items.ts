// Položky kresby předmětů (návrh volného nábytku 4.2): role čáry značky → pero a typ čáry z funkce grafiky
// (základy 11, 32). Podrobnost (hrubá / střední / jemná) vybírá značku šablony, položky jen pero a čáru.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const GROUP = 'Nábytek';
const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });

export const ITEM_DRAW_ITEMS = [
  {
    key: 'item.outline',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – obrys',
    description: 'Půdorys, pohled a řez: obrys značky předmětu (židle, stůl, pohovka, postel).',
    views: ['plan', 'section', 'elevation'],
    line: 'projection',
    defaults: ALL({ visible: true }),
  },
  {
    key: 'item.inner',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – vnitřní čáry',
    description: 'Sedák, opěradlo, područky, matrace, polštáře, dělení sedáků – tenčí pero.',
    views: ['plan', 'section', 'elevation'],
    line: 'projection',
    defaults: ALL({ visible: true, pen: 1 }),
  },
  {
    key: 'item.hidden',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – zakryté části',
    description: 'Nohy a podnož pod deskou nebo sedákem jemně čárkovaně.',
    views: ['plan', 'section', 'elevation'],
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 1, lineType: 'dashed-fine' }),
  },
] as const;
