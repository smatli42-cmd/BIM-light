// Položky kresby elektro (navrh-jednotny-predmet J4, Rozhodl Code 8): přístroje v nábytku jdou ve stylu nebo
// v pohledu skrýt jako podkategorie v Revitu (Visibility/Graphics) – hodnota stylu, místní úprava pohledu.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });

export const ELECTRO_DRAW_ITEMS = [
  {
    key: 'electro.inFurniture',
    kind: 'electro',
    group: 'Elektro',
    label: 'Přístroje v nábytku',
    description:
      'Půdorys: elektro značka předmětu s elektro typem (blok zásuvek v desce stolu, zásuvka ve skříňce). ' +
      'Skrytím zůstanou jen přístroje na stěně a na stropě; legenda je počítá dál (filtr withoutFurniture).',
    views: ['plan'],
    defaults: ALL({ visible: true }),
  },
] as const;
