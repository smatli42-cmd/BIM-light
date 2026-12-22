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
    description: 'Půdorys: obrys značky předmětu (pohled a řez kreslí tělesa předmětu).',
    views: ['plan'],
    line: 'projection',
    defaults: ALL({ visible: true }),
  },
  {
    key: 'item.inner',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – vnitřní čáry',
    description: 'Sedák, opěradlo, područky, matrace, polštáře, dělení sedáků – tenčí pero.',
    views: ['plan'],
    line: 'projection',
    defaults: ALL({ visible: true, pen: 1 }),
  },
  {
    key: 'item.hidden',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – zakryté části',
    description: 'Nohy a podnož pod deskou nebo sedákem jemně čárkovaně.',
    views: ['plan'],
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 1, lineType: 'dashed-fine' }),
  },
  {
    key: 'item.fill',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – výplň',
    description: 'Půdorys: výplně nakreslené ve vlastní značce typu (editor značky); barva výplně.',
    views: ['plan'],
    line: 'projection',
    defaults: ALL({ visible: true, color: '#c8c8c8' }),
  },
  {
    key: 'item.axis',
    kind: 'item',
    group: GROUP,
    label: 'Předmět – osa odpadu',
    description:
      'Řez a pohled: osa odpadu zařizovacího předmětu (umyvadlo, WC, vana) čerchovaně ve výšce parametru ' +
      'drain (návrh Značky 2D kap. 13, Z3); ve výchozím stavu vypnutá, zapne ji nastavení zobrazení.',
    views: ['section'],
    line: 'axis',
    defaults: ALL({ visible: false, pen: 1, lineType: 'dash-dot' }),
  },
] as const;
