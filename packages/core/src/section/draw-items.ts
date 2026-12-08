// Položky kresby řezů a pohledů (návrh nastavení zobrazení 2.2, 2.6): značka řezu v půdorysu, úrovně
// podlaží a zakryté hrany v řezu. Velikosti značek a výškové kóty doplní etapa NZ6.
import { ALWAYS, type DrawItem } from '../style/items/types.ts';

export const SECTION_ITEMS = [
  {
    key: 'section.markLine',
    kind: 'section',
    group: 'Řezy a pohledy',
    label: 'Stopa řezu',
    description: 'Půdorys: tenká čára značky řezu mezi tlustými konci.',
    views: ['plan'],
    line: 'sectionPlane',
    defaults: ALWAYS,
  },
  {
    key: 'section.levelLine',
    kind: 'section',
    group: 'Řezy a pohledy',
    label: 'Úrovně podlaží v řezu',
    description: 'Řez a pohled: vodorovná čára úrovně každého podlaží přes celou kresbu.',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: ALWAYS,
  },
  {
    key: 'section.hiddenEdge',
    kind: 'section',
    group: 'Řezy a pohledy',
    label: 'Zakryté hrany za rovinou řezu',
    description: 'Řez: hrany tělesa za rovinou řezu zakryté jeho vlastním průřezem (konstrukce schodiště).',
    views: ['section'],
    line: 'hidden',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
