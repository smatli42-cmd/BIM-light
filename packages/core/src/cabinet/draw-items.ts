// Položky kresby skříně v půdorysu (návrh nábytku N1, tři podrobnosti – základ 5). Pokyn uživatele 2026-12-11:
// ve Studii (hrubá předloha) nábytek podrobně – všechny dílce, zakryté čárkovaně; v Projektu (střední) zjednodušeně
// – obrys; jemná = dílce. Korpus a dvířka jen na zapnutí ve stylu. Značka otevírání dvířek vždy, drobně
// čárkovaně tenkým perem. Pero a typ čáry z významů čar (funkce grafiky).
import { sameIn, type DrawItem, type ItemDetail, type ItemValue } from '../style/items/types.ts';
import { LEG_ITEMS } from './items-legs.ts';
import { SLIDING_ITEMS } from './items-sliding.ts';
import { SHAPE_ITEMS } from './items-shapes.ts';
import { UPHOLSTERY_ITEMS } from './items-upholstery.ts';

const IN = (...ds: ItemDetail[]): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: ds.includes('coarse') },
  medium: { visible: ds.includes('medium') },
  fine: { visible: ds.includes('fine') },
});

const GROUP = 'Nábytek';

/**
 * Zakryté dílce a dílce za dvířky jemně čárkovaně (připomínka uživatele 2026-12-12, Rozhodl Code
 * STAV-nabytek 85): běžná čárkovaná byla u skříní moc hrubá.
 */
const HIDDEN = (...ds: ItemDetail[]): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: ds.includes('coarse'), lineType: 'dashed-fine' },
  medium: { visible: ds.includes('medium'), lineType: 'dashed-fine' },
  fine: { visible: ds.includes('fine'), lineType: 'dashed-fine' },
});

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
    key: 'cabinet.slatsOutline',
    kind: 'cabinet',
    group: GROUP,
    label: 'Lamelový obklad – obal',
    description:
      'Půdorys, střední podrobnost (skříň obrysem): lamelový obklad (atyp A3d) obalem – líc podkladu a líc lamel.',
    views: ['plan'],
    line: 'projection',
    defaults: IN('medium'),
  },
  {
    key: 'cabinet.slats',
    kind: 'cabinet',
    group: GROUP,
    label: 'Lamely',
    description:
      'Půdorys, Studie a jemná podrobnost (jako Dílce): každá lamela průřezem a pás podkladu (atyp A3d).',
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
    defaults: HIDDEN('coarse', 'fine'),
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
  {
    key: 'cabinet.drawerOpening',
    kind: 'cabinet',
    group: GROUP,
    label: 'Vysunutí zásuvky',
    description:
      'Půdorys: před čelem zásuvky čárkovaný obdélník vysunuté zásuvky v šířce čela (obrázek uživatele ' +
      '2026-12-15); hloubka = podíl hloubky korpusu v %.',
    views: ['plan'],
    line: 'hidden',
    defaults: sameIn({ ...OPENING, options: { share: 25 } }),
    options: {
      share: {
        label: 'Hloubka vysunutí (% hloubky korpusu)',
        description: 'Jak daleko před čelo sahá obdélník vysunuté zásuvky, v procentech hloubky korpusu.',
        type: 'number',
        min: 5,
        max: 100,
      },
    },
  },
  {
    key: 'cabinet.drawerArrow',
    kind: 'cabinet',
    group: GROUP,
    label: 'Šipka vysunutí zásuvky',
    description:
      'Půdorys: šipka ze středu čela zásuvky ven ve směru vysunutí, otevřený hrot (obrázek 2026-12-15).',
    views: ['plan'],
    line: 'projection',
    defaults: sameIn({ visible: true, pen: 1 }),
  },
  {
    key: 'cabinet.viewOpening',
    kind: 'cabinet',
    group: GROUP,
    label: 'Otevírání dvířek v pohledu',
    description:
      'Pohled a řez (N2): úhlopříčky otevírání na čele dvířek – vrchol uprostřed strany závěsů (ČSN 01 3420, ' +
      'jako u oken), drobně čárkovaně tenkým perem.',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: { coarse: OPENING, medium: OPENING, fine: OPENING },
  },
  {
    key: 'cabinet.viewHidden',
    kind: 'cabinet',
    group: GROUP,
    label: 'Skryté hrany nábytku',
    description:
      'Pohled a řez: dílce zakryté bližším dílcem – police za zavřenými dvířky (vzor kap. 3a), v pohledu ' +
      'z boku police a dno za bokem skříně (STAV-interier 6) – jemně čárkovaně.',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: HIDDEN('coarse', 'medium', 'fine'),
  },
  {
    key: 'cabinet.viewPins',
    kind: 'cabinet',
    group: GROUP,
    label: 'Kolíky nastavitelných polic',
    description:
      'Pohled a řez: kroužek pod konci nastavitelné police (leží na kolících v řadě děr po 32 mm) – ' +
      'odliší ji od pevné, konstrukční police. Za zavřenými dvířky se nekreslí. Výchozí jen v jemné ' +
      'podrobnosti (editor skříně, výkres kusu).',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: {
      coarse: { visible: false },
      medium: { visible: false },
      fine: { visible: true, pen: 1 },
    },
  },
  {
    key: 'cabinet.viewGlass',
    kind: 'cabinet',
    group: GROUP,
    label: 'Sklo nábytku',
    description:
      'Pohled a řez (E4c): sklo prosklených dvířek a skleněných dílců k pozorovateli – obrys skla a tři ' +
      'šikmé čárky (jako sklo u oken), tenkým perem.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: {
      coarse: { visible: true, pen: 1 },
      medium: { visible: true, pen: 1 },
      fine: { visible: true, pen: 1 },
    },
  },
  {
    key: 'cabinet.viewMirror',
    kind: 'cabinet',
    group: GROUP,
    label: 'Zrcadlo',
    description:
      'Pohled a řez (E4b): zrcadlo na obkladové desce nebo ve skříni – obrys a dvě šikmé čárky, tenkým perem.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: {
      coarse: { visible: true, pen: 1 },
      medium: { visible: true, pen: 1 },
      fine: { visible: true, pen: 1 },
    },
  },
  {
    key: 'cabinet.viewDims',
    kind: 'cabinet',
    group: GROUP,
    label: 'Kóty skříně',
    description:
      'Pohled a řez (N2, vzor kap. 3a): automatické kóty v celých mm – řetěz světlostí a soklu (bez ' +
      'tlouštěk desek), ' +
      'řetěz čel se spárami („1/2“ u stejných čel), celkové rozměry a poloha úchytek od hrany čela. ' +
      'Výchozí vypnuté ve všech stylech – uživatel kótuje sám běžnou Kótou (připomínka uživatele ' +
      '2026-12-12); editor skříně a „Kóty skříní po dílcích“ v pohledu je kreslí vždy. Pero, barvu a čáru ' +
      'mají jako ostatní kóty (Nastavení kót stylu).',
    views: ['section', 'elevation'],
    defaults: { coarse: { visible: false }, medium: { visible: false }, fine: { visible: false } },
  },
  {
    key: 'cabinet.viewNiche',
    kind: 'cabinet',
    group: GROUP,
    label: 'Nesedící nika spotřebiče',
    description:
      'Pohled a řez: přihrádka, do které se vestavný spotřebič nevejde (hláška niky), orámovaná barevně ' +
      '(STAV-nabytek-spotrebice E4). Výchozí vypnuté ve všech stylech – editor skříně ho kreslí vždy.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: {
      coarse: { visible: false, pen: 4, color: '#d02020' },
      medium: { visible: false, pen: 4, color: '#d02020' },
      fine: { visible: false, pen: 4, color: '#d02020' },
    },
  },
  {
    key: 'cabinet.cutBold',
    kind: 'cabinet',
    group: GROUP,
    label: 'Řez nábytkem tlustou čarou',
    description:
      'Řez: obrys proříznutých dílců skříní, pracovních desek a předmětů perem řezu, nebo vlastním perem, ' +
      'typem čáry a barvou odsud. Vypnuto = tence perem pohledu.',
    views: ['section'],
    line: 'cut',
    defaults: IN('coarse', 'medium', 'fine'),
  },
  ...SLIDING_ITEMS,
  ...LEG_ITEMS,
  ...UPHOLSTERY_ITEMS,
  ...SHAPE_ITEMS,
] as const satisfies readonly DrawItem[];
