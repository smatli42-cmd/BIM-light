// Položky kresby zakrývání nábytku v půdorysu (STAV-zakryvani-pudorys): zakrytá část, kusy nad rovinou řezu
// a sklo. Platí pro skříně, předměty i pracovní desky společně.
import { sameIn } from '../style/items/types.ts';

const GROUP = 'Nábytek';

/** Co s kusem celým nad rovinou řezu (horní skříňka, digestoř). */
export const ABOVE_MODES = ['cover', 'dashed', 'none'] as const;
export type AboveMode = (typeof ABOVE_MODES)[number];
export const ABOVE_NAMES: Readonly<Record<AboveMode, string>> = {
  cover: 'Zakryjí spodní',
  dashed: 'Čárkovaně nad spodními',
  none: 'Nekreslit',
};

const above = (mode: AboveMode) => ({ pen: 2 as const, lineType: 'dashed-fine' as const, options: { mode } });

export const PLAN_COVER_ITEMS = [
  {
    key: 'furniture.covered',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nábytek zakrytý jiným kusem',
    description:
      'Půdorys: část nábytku, která je pod vyšším kusem (židle pod stolem). Vypnuto = nekreslí se, ' +
      'zapnuto = jemně čárkovaně.',
    views: ['plan'],
    line: 'hidden',
    defaults: sameIn({ visible: false, pen: 1, lineType: 'dashed-fine' }),
  },
  {
    key: 'furniture.above',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nábytek nad rovinou řezu',
    description:
      'Půdorys: kusy celé nad rovinou řezu (horní skříňky, police, digestoř). Čára platí pro volbu Čárkovaně.',
    views: ['plan'],
    line: 'above',
    always: true,
    defaults: { coarse: above('cover'), medium: above('dashed'), fine: above('dashed') },
    options: {
      mode: {
        label: 'Horní kusy',
        description:
          'cover = kreslí se plně a zakryjí spodní, dashed = čárkovaně nad spodními a nezakrývají, none = nekreslí se',
        enum: ABOVE_MODES,
        names: ABOVE_NAMES,
      },
    },
  },
  {
    key: 'furniture.glass',
    kind: 'cabinet',
    group: GROUP,
    label: 'Průhledný nábytek (sklo)',
    description: 'Půdorys: jestli díl z průhledného materiálu (skleněná deska) zakrývá, co je pod ním.',
    views: ['plan'],
    always: true,
    defaults: sameIn({ options: { covers: false } }),
    options: {
      covers: { label: 'Zakrývá', description: 'ano = skleněná deska zakrývá jako plná' },
    },
  },
] as const;

const KEYS: ReadonlySet<string> = new Set(PLAN_COVER_ITEMS.map((x) => x.key));
/** Je položka společná všemu nábytku? */
export const isPlanCoverItem = (key: string): boolean => KEYS.has(key);
