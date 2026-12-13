// Položky kresby pracovní desky (E4e): obrys a spoje v půdorysu, pero a typ čáry z funkce grafiky
// (základy 11, 32). Pohled a řez kreslí tělesa desky (worktop/section.ts) jako u skříně.
import type { ItemDetail, ItemValue } from '../style/items/types.ts';

const GROUP = 'Nábytek';
const ALL = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({ coarse: v, medium: v, fine: v });

export const WORKTOP_ITEMS = [
  {
    key: 'worktop.outline',
    kind: 'worktop',
    group: GROUP,
    label: 'Pracovní deska – obrys',
    description: 'Půdorys: obrys pracovní desky přes skříňky (s přesahy).',
    views: ['plan'],
    line: 'projection',
    defaults: ALL({ visible: true }),
  },
  {
    key: 'worktop.joints',
    kind: 'worktop',
    group: GROUP,
    label: 'Pracovní deska – spoje',
    description: 'Půdorys: spoje mezi kusy desky tenčím perem.',
    views: ['plan'],
    line: 'projection',
    defaults: ALL({ visible: true, pen: 1 }),
  },
] as const;
