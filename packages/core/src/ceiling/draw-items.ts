// Položky kresby podhledů (návrh podhledů, kap. 5; základy 11, 32): význam čáry a pero, vše jde změnit stylem
// i pohledem.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const GROUP = 'Podhledy';
const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });
/** Rošt a závěsy jen ve střední a vysoké podrobnosti. */
const DETAILED = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { ...v, visible: false },
  medium: v,
  fine: v,
});

export const CEILING_ITEMS = [
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['plan'],
    key: 'ceiling.edge',
    label: 'Podhled – hrany v půdorysu',
    description:
      'Půdorys: čelo mezi dvěma výškami a volný okraj podhledu nad rovinou řezu, čárkovaně. Podhled v jedné výšce přes ' +
      'celou místnost žádnou hranu nemá.',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['plan'],
    key: 'ceiling.neck',
    label: 'Podhled – rub kaslíku v půdorysu',
    description:
      'Půdorys: svislá deska LED kaslíku, plovoucí hrany nebo krček ostrůvku nad přesahem spodní desky.',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 1 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['plan', 'section'],
    key: 'ceiling.led',
    label: 'Podhled – LED pásek',
    description: 'Půdorys: LED pásek podél hrany podhledu, čárkovaně a barevně. Řez: průřez pásku v profilu.',
    line: 'hidden',
    defaults: ALL({ visible: true, pen: 3, color: '#e08a00' }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['section'],
    key: 'ceiling.metal',
    label: 'Podhled – kolejnice a profily hran',
    description:
      'Řez: záclonové kolejnice, úhelník LED a hliníkové profily hran (střední a vysoká podrobnost).',
    line: 'projection',
    defaults: DETAILED({ visible: true, pen: 1 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['section'],
    key: 'ceiling.grid',
    label: 'Podhled – profily roštu',
    description: 'Řez: schematické profily roštu nad deskou (střední a vysoká podrobnost).',
    line: 'projection',
    defaults: DETAILED({ visible: true, pen: 1 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['section'],
    key: 'ceiling.hanger',
    label: 'Podhled – závěsy',
    description: 'Řez: závěsy od roštu ke stropu (střední a vysoká podrobnost).',
    line: 'projection',
    defaults: DETAILED({ visible: true, pen: 1 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['section'],
    key: 'ceiling.level',
    label: 'Podhled – výška',
    description: 'Řez: rámeček s výškou spodního líce podhledu nad podlahou ±0,000.',
    line: 'projection',
    defaults: ALL({ visible: true, pen: 2 }),
  },
  {
    kind: 'ceiling',
    group: GROUP,
    views: ['section', 'elevation'],
    key: 'ceiling.view',
    label: 'Podhled – hrana za rovinou řezu',
    description: 'Řez: okraj podhledu, který rovina řezu neprotíná.',
    line: 'projection',
    defaults: ALL({ visible: true }),
  },
] as const;
