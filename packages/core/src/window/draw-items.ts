// Položky kresby oken a dveří (NZ3, akceptační list v STAV-zobrazeni › NZ3): skupiny Okna (`window.*`)
// a Dveře (`door.*`) jako kategorie v Revitu. Tovární hodnoty = kresba před NZ3 (Studie / Projekt / jemná);
// co dřív generátor větvil podle podrobnosti, je tady (rám dveří obrys / průřezy, profily křídel, zábradlí,
// řez, rozeta a zámek). Společné části obou druhů: fill-items.ts.
import { ALWAYS, FROM, NEVER, sameIn, type DrawItem } from '../style/items/types.ts';
import { fillItems, FORM_OPTION, part } from './fill-items.ts';

const OKNA = 'Okna';
const DVERE = 'Dveře';

const OPENING_LINE = { visible: true, lineType: 'dashed-fine' } as const;

const WINDOW_ONLY = [
  {
    key: 'window.planFrame',
    kind: 'opening',
    group: OKNA,
    label: 'Rám a sloupky okna v půdorysu',
    description:
      'Půdorys: obdélníky rámu u ostění a sloupků (šířka × hloubka profilu, vzor uživatele 2026-12-10).',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'window.planGlass',
    kind: 'opening',
    group: OKNA,
    label: 'Zasklení okna v půdorysu',
    description: 'Půdorys: sklo čarou v ose křídla (bez křídel v ose rámu).',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'window.planSash',
    kind: 'opening',
    group: OKNA,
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
    group: OKNA,
    label: 'Naznačení otevírání okna v půdorysu',
    description:
      'Půdorys: otvíravé křídlo okna drobně čárkovaně pootevřené – od závěsu k volnému rohu a obloučkem zpět ' +
      '(vzor uživatele 2026-12-10).',
    views: ['plan'],
    line: 'hidden',
    // Drobné čárky podle vzoru uživatele (připomínka 2026-12-10: i krátká čárkovaná byla dlouhá).
    defaults: sameIn(OPENING_LINE),
    quick: true,
  },
  {
    key: 'window.planTilt',
    kind: 'opening',
    group: OKNA,
    label: 'Naznačení vyklápění okna v půdorysu',
    description:
      'Půdorys: sklopné a otvíravě-sklopné křídlo – drobně čárkovaný obdélník vyklopení od vnitřního líce ' +
      'křídla, šířka křídla (obrázek uživatele 2026-12-10). Hloubka 0 = jako pootevřené křídlo z boku.',
    views: ['plan'],
    line: 'hidden',
    defaults: sameIn({ ...OPENING_LINE, options: { depth: 0 } }),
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
    key: 'window.viewOpening',
    kind: 'opening',
    group: OKNA,
    label: 'Směr otevírání v pohledu',
    description:
      'Pohled, fasáda, řez: značka otevírání – čáry z rohů u pantů, vrchol u kliky, sklopné ' +
      'vrcholem nahoru, posuvné šipka; od pozorovatele zvlášť položkou. Volba „jen hlavní směr“ nechá ' +
      'u otvíravě-sklopného jen otvíravou. Čára drobně čárkovaná (připomínka uživatele 2026-12-10).',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: sameIn({ ...OPENING_LINE, options: { mainOnly: false } }),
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
    key: 'window.tag',
    kind: 'opening',
    group: OKNA,
    label: 'Popiska okna (O01)',
    description:
      'Půdorys: popiska podle typu popisky okna (výchozí kolečko s označením O01, O02… podle pořadí přidání) ' +
      'před vnějším lícem s odkazovou čarou do okna; jde táhnout.',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'window.viewTag',
    kind: 'opening',
    group: OKNA,
    label: 'Popiska okna v řezu a pohledu (O01)',
    description:
      'Řez, pohled, fasáda: popiska stejného typu jako v půdorysu – na středu viditelného okna, u okna ' +
      'v rovině řezu vedle vnějšího líce. Zakryté okno se nepopisuje; jde táhnout. Výchozí vypnutá.',
    views: ['section', 'elevation'],
    defaults: NEVER,
    quick: true,
  },
] as const;

const DOOR_ONLY = [
  {
    key: 'door.planFrame',
    kind: 'opening',
    group: DVERE,
    label: 'Zárubeň a sloupky dveří v půdorysu',
    description:
      'Půdorys: rám (zárubeň) dveří. Obrys = jeden obdélník hloubky rámu tenkou čarou (Studie), průřezy = ' +
      'profily rámu a sloupků perem řezu (Projekt).',
    views: ['plan'],
    line: 'cut',
    defaults: {
      coarse: { visible: true, options: { form: 'outline' } },
      medium: { visible: true, options: { form: 'profiles' } },
      fine: { visible: true, options: { form: 'profiles' } },
    },
    options: { form: FORM_OPTION },
  },
  {
    key: 'door.planSwing',
    kind: 'opening',
    group: DVERE,
    label: 'Křídlo a otevírání dveří v půdorysu',
    description:
      'Půdorys: dveřní křídlo pootevřené o zvolený úhel (výchozí 90°) s čarou otevírání – oblouk (ČSN 01 3420), ' +
      'přímka od konce křídla k zavřenému rohu, nebo bez čáry; posuvné křídlo se šipkou.',
    views: ['plan'],
    line: 'projection',
    defaults: sameIn({ visible: true, options: { swing: 'arc', angle: 90 } }),
    options: {
      swing: {
        label: 'Čára otevírání',
        description: 'arc = oblouk, line = přímka (tětiva), none = jen křídlo.',
        enum: ['arc', 'line', 'none'],
        names: { arc: 'oblouk', line: 'přímka', none: 'bez čáry' },
      },
      angle: {
        label: 'Úhel otevření (°)',
        description: 'O kolik je křídlo v půdorysu pootevřené; 90 = kolmo ke stěně.',
        type: 'number',
        min: 15,
        max: 180,
      },
    },
    quick: true,
  },
  {
    key: 'door.planSash',
    kind: 'opening',
    group: DVERE,
    label: 'Profily křídel bočních polí v půdorysu',
    description:
      'Půdorys: profily křídel prosklených polí dveří (nadsvětlík, boční pole) u rámu; tovární jen jemná.',
    views: ['plan'],
    line: 'projection',
    defaults: FROM.fine,
  },
  {
    key: 'door.viewOpening',
    kind: 'opening',
    group: DVERE,
    label: 'Směr otevírání dveří v pohledu',
    description:
      'Pohled, fasáda, řez: značka otevírání dveřního křídla – čáry z rohů u pantů, vrchol u kliky, posuvné ' +
      'šipka; od pozorovatele zvlášť položkou. Čára drobně čárkovaná.',
    views: ['section', 'elevation'],
    line: 'hidden',
    defaults: sameIn(OPENING_LINE),
    quick: true,
  },
  {
    key: 'door.label',
    kind: 'opening',
    group: DVERE,
    label: 'Popiska dveří (šířka / výška)',
    description:
      'Půdorys: popiska podle typu v ose dveří přes tloušťku stěny (výchozí nad čarou průchod mezi zárubní, ' +
      'pod ní výška otvoru).',
    views: ['plan'],
    defaults: part(false, true),
    quick: true,
  },
  {
    key: 'door.tag',
    kind: 'opening',
    group: DVERE,
    label: 'Označení dveří (D01)',
    description:
      'Půdorys: popiska podle typu před dveřmi (výchozí kolečko D01, D02…) jako u oken; ve výchozím stavu ' +
      'vypnuté.',
    views: ['plan'],
    defaults: part(false, false),
    quick: true,
  },
  {
    key: 'door.viewTag',
    kind: 'opening',
    group: DVERE,
    label: 'Označení dveří v řezu a pohledu (D01)',
    description:
      'Řez, pohled, fasáda: označení stejného typu jako v půdorysu – na středu viditelných dveří, u dveří ' +
      'v rovině řezu vedle vnějšího líce. Zakryté dveře se nepopisují; jde táhnout. Výchozí vypnuté.',
    views: ['section', 'elevation'],
    defaults: NEVER,
    quick: true,
  },
  {
    key: 'door.viewLabel',
    kind: 'opening',
    group: DVERE,
    label: 'Popiska dveří v řezu a pohledu (šířka / výška)',
    description:
      'Řez, pohled, fasáda: popiska stejného typu jako v ose dveří v půdorysu (výchozí průchod a výška ' +
      'otvoru), vodorovně na dveřích. Výchozí vypnutá.',
    views: ['section', 'elevation'],
    defaults: NEVER,
    quick: true,
  },
] as const;

export const WINDOW_ITEMS = [
  ...WINDOW_ONLY,
  ...fillItems('window', OKNA, 'okno', 'okna'),
  ...DOOR_ONLY,
  ...fillItems('door', DVERE, 'dveře', 'dveří'),
] as const satisfies readonly DrawItem[];
