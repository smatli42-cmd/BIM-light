// Položky kresby čalounění desky (STAV-calouneni 5): švy, knoflíky a lem v půdorysu jen v jemné podrobnosti, vrstvy
// v řezu a švy v pohledu od střední. Vypnuto = jen obrys pole.
import type { DrawItem } from '../style/items/types.ts';

const ON = { visible: true };
const OFF = { visible: false };

export const UPHOLSTERY_ITEMS = [
  {
    key: 'cabinet.upholsterySeams',
    kind: 'cabinet',
    group: 'Nábytek',
    label: 'Prošití čalounění',
    description:
      'Půdorys: švy, knoflíky a lem čalounění na desce. Vypnuto = jen obrys (střední a hrubá podrobnost).',
    views: ['plan'],
    line: 'projection',
    defaults: { coarse: OFF, medium: OFF, fine: ON },
  },
  {
    key: 'cabinet.viewUpholstery',
    kind: 'cabinet',
    group: 'Nábytek',
    label: 'Čalounění podrobně',
    description:
      'Pohled a řez: v pohledu švy, knoflíky a lem, v řezu podklad, pěna a potah zvlášť. Vypnuto = jen obrys ' +
      'pole (hrubá podrobnost).',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: { coarse: OFF, medium: ON, fine: ON },
  },
] as const satisfies readonly DrawItem[];
