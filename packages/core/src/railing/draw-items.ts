// Položky kresby zábradlí (návrh nastavení zobrazení 2.2, 2.6; etapa NZ5): v půdorysu madlo pod a nad rovinou
// řezu (osa, nebo oba okraje) a sloupky, v řezu a pohledu společná sada těles (stair/solid-items.ts). Tovární
// hodnoty = kresba před NZ5.
import { solidItems } from '../stair/solid-items.ts';
import { FROM, type DrawItem } from '../style/items/types.ts';

const GROUP = 'Schodiště a zábradlí';
const base = { kind: 'railing', group: GROUP, views: ['plan'] } as const;

const HANDRAIL = {
  coarse: { visible: true, options: { form: 'axis' } },
  medium: { visible: true, options: { form: 'axis' } },
  fine: { visible: true, options: { form: 'edges' } },
} as const;
const HANDRAIL_FORM = {
  label: 'Madlo',
  description: 'axis = jedna čára v ose madla, edges = dvě čáry po okrajích madla.',
  enum: ['axis', 'edges'],
  names: { axis: 'osa', edges: 'dvě čáry' },
} as const;

export const RAILING_ITEMS = [
  {
    ...base,
    key: 'railing.lines',
    label: 'Madlo zábradlí pod rovinou řezu',
    description:
      'Půdorys: madlo (i celé v podlaží nad schodištěm); tovární v ose, jemná podrobnost dvě čáry.',
    line: 'stairs',
    defaults: HANDRAIL,
    options: { form: HANDRAIL_FORM },
  },
  {
    ...base,
    key: 'railing.above',
    label: 'Madlo zábradlí nad rovinou řezu',
    description: 'Půdorys: madlo zábradlí na rameni nad zlomem (nad rovinou řezu).',
    line: 'stairsAbove',
    defaults: HANDRAIL,
    options: { form: HANDRAIL_FORM },
  },
  {
    ...base,
    key: 'railing.posts',
    label: 'Sloupky zábradlí v půdorysu',
    description: 'Půdorys: obrysy sloupků, které začínají pod rovinou řezu; tovární jen jemná podrobnost.',
    line: 'stairs',
    defaults: FROM.fine,
  },
  ...solidItems('railing', { group: GROUP, of: 'zábradlí' }),
] as const satisfies readonly DrawItem[];
