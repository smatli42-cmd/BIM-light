// Barva úprav povrchů v Nastavení zobrazení (H1c, připomínky uživatele 13. 12.: „v řezu chci vidět malby
// a barvy, nejen spárořez“): skupina Úpravy povrchů. Barva podlahy v půdorysu je jako Cover fill v Archicadu
// (Revit: barva materiálu) a ve výchozích stylech je vypnutá, ať se výkresy nezmění; líce stěn v řezu
// a pohledu mají barvu úpravy vždy (malba, obklad, zóny). Obojí řídí i vrstva Úpravy povrchů.
import { ALWAYS, NEVER, type DrawItem } from '../style/items/types.ts';

export const FINISH_GROUP = 'Úpravy povrchů';

export const COVERING_ITEMS = [
  {
    key: 'covering.floorFill',
    kind: 'room',
    group: FINISH_GROUP,
    label: 'Barva podlahy v půdorysu',
    description:
      'Půdorys: plná výplň místnosti barvou úpravy podlahy (dlažba, parkety, stěrka) pod vším ostatním – ' +
      'jako Cover fill v Archicadu. Ve výchozích stylech vypnutá.',
    views: ['plan'],
    defaults: NEVER,
  },
  {
    key: 'covering.wallFill',
    kind: 'room',
    group: FINISH_GROUP,
    label: 'Barva úprav stěn v řezu',
    description:
      'Řez a pohled: líce stěn natočené k divákovi v barvě úpravy (malba, obklad, zóny); spárořez a šrafy ' +
      'leží nad ní, otvory ji přeruší.',
    views: ['section', 'elevation'],
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
