// Položky kresby skříně v půdorysu (návrh nábytku N1, tři podrobnosti – základ 5): hrubá = obrys, střední =
// korpus a dvířka, jemná = všechny dílce (zakryté čárkovaně); značka otevírání dvířek od střední, ve stylu
// vypínatelná. Pero a typ čáry z významů čar (funkce grafiky).
import { FROM, type DrawItem, type ItemDetail, type ItemValue } from '../style/items/types.ts';

const ONLY = (d: ItemDetail): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: d === 'coarse' },
  medium: { visible: d === 'medium' },
  fine: { visible: d === 'fine' },
});

const GROUP = 'Nábytek';

export const CABINET_ITEMS = [
  {
    key: 'cabinet.outline',
    kind: 'cabinet',
    group: GROUP,
    label: 'Obrys skříně',
    description: 'Půdorys, hrubá podrobnost: obrys celé skříně (značka).',
    views: ['plan'],
    line: 'projection',
    defaults: ONLY('coarse'),
  },
  {
    key: 'cabinet.body',
    kind: 'cabinet',
    group: GROUP,
    label: 'Korpus a dvířka',
    description: 'Půdorys, střední podrobnost: obrys korpusu a jednotlivá dvířka.',
    views: ['plan'],
    line: 'projection',
    defaults: ONLY('medium'),
  },
  {
    key: 'cabinet.boards',
    kind: 'cabinet',
    group: GROUP,
    label: 'Dílce',
    description: 'Půdorys, jemná podrobnost: každý dílec viditelný shora (boky, strop, záda, dvířka).',
    views: ['plan'],
    line: 'projection',
    defaults: ONLY('fine'),
  },
  {
    key: 'cabinet.hidden',
    kind: 'cabinet',
    group: GROUP,
    label: 'Zakryté dílce',
    description: 'Půdorys, jemná podrobnost: dílce pod stropem skříně (police, dno, sokl) čárkovaně.',
    views: ['plan'],
    line: 'hidden',
    defaults: ONLY('fine'),
  },
  {
    key: 'cabinet.opening',
    kind: 'cabinet',
    group: GROUP,
    label: 'Otevírání dvířek',
    description:
      'Půdorys: značka otevírání dvířek jako u oken – čárkovaná přímka v plné šířce křídla a oblouček ' +
      'zpět k zavřenému křídlu (pokyn uživatele 2026-12-10).',
    views: ['plan'],
    line: 'hidden',
    defaults: FROM.medium,
  },
] as const satisfies readonly DrawItem[];
