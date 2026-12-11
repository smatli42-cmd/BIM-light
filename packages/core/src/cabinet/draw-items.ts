// Položky kresby skříně v půdorysu (návrh nábytku N1, tři podrobnosti – základ 5). Pokyn uživatele 2026-12-11:
// ve Studii (hrubá předloha) nábytek podrobně – všechny dílce, zakryté čárkovaně; v Projektu (střední) zjednodušeně
// – obrys; jemná = dílce. Korpus a dvířka jen na zapnutí ve stylu. Značka otevírání dvířek vždy, drobně
// čárkovaně tenkým perem. Pero a typ čáry z významů čar (funkce grafiky).
import { type DrawItem, type ItemDetail, type ItemValue } from '../style/items/types.ts';

const IN = (...ds: ItemDetail[]): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: ds.includes('coarse') },
  medium: { visible: ds.includes('medium') },
  fine: { visible: ds.includes('fine') },
});

const GROUP = 'Nábytek';

/** Otevírání dvířek: čárkovaná drobná, pero 1 (nejtenčí, pokyn uživatele 2026-12-11). */
const OPENING: ItemValue = { visible: true, lineType: 'dashed-fine', pen: 1 };

export const CABINET_ITEMS = [
  {
    key: 'cabinet.outline',
    kind: 'cabinet',
    group: GROUP,
    label: 'Obrys skříně',
    description: 'Půdorys, Projekt (střední podrobnost): obrys celé skříně – zjednodušená značka.',
    views: ['plan'],
    line: 'projection',
    defaults: IN('medium'),
  },
  {
    key: 'cabinet.body',
    kind: 'cabinet',
    group: GROUP,
    label: 'Korpus a dvířka',
    description: 'Půdorys: obrys korpusu a jednotlivá dvířka (výchozí vypnuto, zapíná se ve stylu).',
    views: ['plan'],
    line: 'projection',
    defaults: IN(),
  },
  {
    key: 'cabinet.boards',
    kind: 'cabinet',
    group: GROUP,
    label: 'Dílce',
    description:
      'Půdorys, Studie a jemná podrobnost: každý dílec viditelný shora (boky, strop, záda, dvířka, zaklopení).',
    views: ['plan'],
    line: 'projection',
    defaults: IN('coarse', 'fine'),
  },
  {
    key: 'cabinet.hidden',
    kind: 'cabinet',
    group: GROUP,
    label: 'Zakryté dílce',
    description:
      'Půdorys, Studie a jemná podrobnost: dílce pod stropem skříně (police, dno, sokl) čárkovaně.',
    views: ['plan'],
    line: 'hidden',
    defaults: IN('coarse', 'fine'),
  },
  {
    key: 'cabinet.opening',
    kind: 'cabinet',
    group: GROUP,
    label: 'Otevírání dvířek',
    description:
      'Půdorys: značka otevírání dvířek jako u oken – čárkovaná přímka v plné šířce křídla a oblouček ' +
      'zpět k zavřenému křídlu (pokyn uživatele 2026-12-10), drobně čárkovaně tenkým perem (2026-12-11).',
    views: ['plan'],
    line: 'hidden',
    defaults: {
      coarse: OPENING,
      medium: OPENING,
      fine: OPENING,
    },
  },
] as const satisfies readonly DrawItem[];
