// Položky kresby oken a dveří. NZ1: dřívější „podprvky kresby“ (zatím jen vidět / skrýt, rychlá volba
// v panelu Vrstvy) a čára značky otevírání od pozorovatele; rám, sklo, křídlo, oblouk… doplní etapa NZ3.
import { sameIn, type DrawItem, type ItemDetail, type ItemValue } from '../style/items/types.ts';

/** Výchozí stav dřívějšího podprvku: Studie (hrubá) a Projekt (střední, jemná). */
const part = (study: boolean, project: boolean): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: study },
  medium: { visible: project },
  fine: { visible: project },
});

export const WINDOW_ITEMS = [
  {
    key: 'window.planSwing',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Křídlo a oblouk otvírání dveří v půdorysu',
    description:
      'Půdorys: dveřní křídlo otevřené o 90° s obloukem otvírání, posuvné křídlo se šipkou (ČSN 01 3420).',
    views: ['plan'],
    defaults: part(true, true),
    quick: true,
  },
  {
    key: 'window.planSash',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Křídla okna v půdorysu',
    description:
      'Půdorys: křídla okna s profily a sklem v ose křídla (vzor uživatele 2026-12-10); bez nich jen rám ' +
      'a sklo v ose rámu.',
    views: ['plan'],
    defaults: part(false, true),
  },
  {
    key: 'window.planOpening',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Naznačení otevírání okna v půdorysu',
    description:
      'Půdorys: otvíravé křídlo okna drobně čárkovaně pootevřené – od závěsu k volnému rohu a obloučkem zpět ' +
      '(vzor uživatele 2026-12-10).',
    views: ['plan'],
    line: 'hidden',
    // Drobné čárky podle vzoru uživatele (připomínka 2026-12-10: i krátká čárkovaná byla dlouhá).
    defaults: {
      coarse: { visible: true, lineType: 'dashed-fine' },
      medium: { visible: true, lineType: 'dashed-fine' },
      fine: { visible: true, lineType: 'dashed-fine' },
    },
    quick: true,
  },
  {
    key: 'window.planTilt',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Naznačení vyklápění okna v půdorysu',
    description:
      'Půdorys: sklopné a otvíravě-sklopné křídlo – drobně čárkovaný obdélník vyklopení od vnitřního líce ' +
      'křídla, šířka křídla (obrázek uživatele 2026-12-10). Hloubka 0 = jako pootevřené křídlo z boku.',
    views: ['plan'],
    line: 'hidden',
    defaults: sameIn({ visible: true, lineType: 'dashed-fine', options: { depth: 0 } }),
    options: {
      depth: {
        label: 'Hloubka vyklopení (mm)',
        description: 'Jak daleko od křídla sahá obdélník vyklopení; 0 = jako pootevřené křídlo z boku.',
        type: 'number',
        min: 0,
        max: 2000,
      },
    },
    quick: true,
  },
  {
    key: 'window.planHardware',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Kování v půdorysu',
    description: 'Půdorys: klika / madlo u křídla na straně proti závěsům.',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.viewOpening',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Směr otevírání v pohledu',
    description:
      'Pohled, fasáda, řez: značka otevírání – čáry z rohů u pantů, vrchol u kliky, sklopné ' +
      'vrcholem nahoru, posuvné šipka; k pozorovateli i od něj zvlášť položkou. Všechny značky ve všech ' +
      'podrobnostech; volba „jen hlavní směr“ nechá u otvíravě-sklopného jen otvíravou. Čára drobně čárkovaná ' +
      'zevnitř i zvenku (připomínka uživatele 2026-12-10).',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: sameIn({ visible: true, lineType: 'dashed-fine', options: { mainOnly: false } }),
    options: {
      mainOnly: {
        label: 'Jen hlavní směr',
        description: 'Otvíravě-sklopné křídlo jen se značkou otvírání z boku (bez sklopné).',
        type: 'boolean',
      },
    },
    quick: true,
  },
  {
    key: 'window.viewOpeningBack',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Značka otevírání od pozorovatele',
    description:
      'Pohled, fasáda, řez: čára značky otevírání křídla, které se otvírá od pozorovatele (zakrytá hrana), ' +
      'drobně čárkovaná jako k pozorovateli (připomínka uživatele 2026-12-10).',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: sameIn({ visible: true, lineType: 'dashed-fine' }),
  },
  {
    key: 'window.viewHardware',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Kování v pohledu',
    description: 'Pohled, fasáda, řez: klika / madlo / koule na křídle (ze strany, kde kování je).',
    views: ['section', 'elevation'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.sills',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Parapety',
    description: 'Vnitřní a vnější parapet v půdorysu a v pohledu.',
    views: ['plan', 'section', 'elevation'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.tag',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Popiska okna (O01)',
    description:
      'Půdorys: kroužek s označením okna (O01, O02… podle pořadí přidání, jde přepsat) před vnějším lícem ' +
      's odkazovou čarou do okna; kroužek jde táhnout.',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.doorLabel',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Popiska dveří (šířka / výška)',
    description:
      'Půdorys: čára středem dveří přes tloušťku stěny, nad ní šířka dveří (průchod mezi zárubní), pod ní ' +
      'výška otvoru.',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.doorTag',
    kind: 'opening',
    group: 'Okna a dveře',
    label: 'Označení dveří (D01)',
    description: 'Půdorys: kroužek s označením dveří (D01, D02…) jako u oken; ve výchozím stavu vypnuté.',
    views: ['plan'],
    defaults: part(false, false),
    quick: true,
  },
] as const satisfies readonly DrawItem[];
