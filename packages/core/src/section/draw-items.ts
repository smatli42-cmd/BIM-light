// Položky kresby řezů a pohledů (návrh nastavení zobrazení 2.2, 2.6): značka řezu v půdorysu (stopa, konce,
// šipka, písmeno – NZ6), úrovně podlaží a zakryté hrany v řezu.
import { factorySize, paperSize } from '../style/items/paper-option.ts';
import { MARK_SIZES } from './mark-place.ts';
import { ALWAYS, FROM, sameIn, type DrawItem } from '../style/items/types.ts';

const mark = { kind: 'section', group: 'Řezy a pohledy', views: ['plan'] } as const;
type Part = keyof typeof MARK_SIZES;
/** Velikosti značky: výchozí z výšky popisu projektu (násobky MARK_SIZES). */
const markSize = (label: string, description: string, part: Part) =>
  paperSize(label, description, [0.5, 30], ['labelText'], MARK_SIZES[part]);
const sized = (part: Part) =>
  sameIn({ visible: true, lineType: 'solid', options: { size: factorySize('labelText', MARK_SIZES[part]) } });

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
    ...mark,
    key: 'section.markEnd',
    label: 'Konce značky řezu',
    description: 'Půdorys: krátké tlusté úsečky na koncích a v zalomení řezu.',
    line: 'cut',
    defaults: sized('end'),
    options: {
      size: markSize('Délka (mm)', 'Délka koncové úsečky (mm na papíře); v zalomení polovina.', 'end'),
    },
  },
  {
    ...mark,
    key: 'section.markArrow',
    label: 'Šipka značky řezu',
    description: 'Půdorys: šipka ve směru pohledu a odkaz ke značce odsunuté kvůli překryvu.',
    line: 'projection',
    defaults: sized('arrow'),
    options: { size: markSize('Délka (mm)', 'Délka šipky (mm na papíře).', 'arrow') },
  },
  {
    ...mark,
    key: 'section.markLetter',
    label: 'Písmeno řezu',
    description: 'Půdorys: označení řezu u obou konců (A, B…).',
    line: 'projection',
    defaults: sized('letter'),
    options: { size: markSize('Výška písmene (mm)', 'Výška písmene (mm na papíře).', 'letter') },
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
    description:
      'Řez: hrany tělesa za rovinou řezu zakryté jeho vlastním průřezem (konstrukce schodiště); tovární od ' +
      'střední podrobnosti.',
    views: ['section'],
    line: 'hidden',
    defaults: FROM.medium,
    alsoIn: ['Schodiště a zábradlí'],
  },
] as const satisfies readonly DrawItem[];
