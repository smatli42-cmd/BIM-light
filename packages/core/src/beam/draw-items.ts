// Položky kresby trámu a krovu (návrh nastavení zobrazení 2.2, 2.6). Trám má jeden materiál, ze šablony
// vrstvených konstrukcí tedy jen obrys řezu, šrafu a hrany v pohledu; kříž, šrafa příčného řezu a vyčernění oceli
// podle ČSN 01 3420 (beam/csn.ts, docs/STAV-krov.md). Značka a popis prvku krovu jsou dřívější „podprvky kresby“ (rychlá volba v panelu Vrstvy).
import { ALWAYS, FROM, NEVER, type DrawItem } from '../style/items/types.ts';

/** Hrubá a střední podrobnost ano, jemná ne (kříž a vyčernění nahradí šrafa materiálu). */
const UNTIL_MEDIUM = { ...ALWAYS, fine: { visible: false } };

export const BEAM_ITEMS = [
  {
    key: 'beam.cut',
    kind: 'beam',
    group: 'Krov',
    label: 'Obrys řezu trámu',
    description: 'Půdorys a řez: obrys průřezu trámu nebo sloupku v rovině řezu perem řezu.',
    views: ['plan', 'section'],
    line: 'cut',
    defaults: ALWAYS,
  },
  {
    key: 'beam.hatch',
    kind: 'beam',
    group: 'Krov',
    label: 'Výplň a šrafa podélného řezu trámu',
    description:
      'Půdorys a řez: výplň a šrafa materiálu trámu proříznutého podél osy (krokev ve své rovině); tovární ' +
      'od střední podrobnosti.',
    views: ['plan', 'section'],
    defaults: FROM.medium,
    alsoIn: ['Šrafy'],
  },
  {
    key: 'beam.hatchCross',
    kind: 'beam',
    group: 'Krov',
    label: 'Výplň a šrafa příčného řezu trámu',
    description:
      'Půdorys a řez: výplň a šrafa materiálu trámu proříznutého napříč (sloupek v půdorysu) a ocelového ' +
      'profilu; tovární jen jemná podrobnost, jinak kříž nebo vyčernění.',
    views: ['plan', 'section'],
    defaults: FROM.fine,
    alsoIn: ['Šrafy'],
  },
  {
    key: 'beam.cross',
    kind: 'beam',
    group: 'Krov',
    label: 'Kříž průřezu trámu',
    description:
      'Půdorys a řez: úhlopříčky dřeva řezaného napříč (ČSN 01 3420); tovární hrubá a střední podrobnost.',
    views: ['plan', 'section'],
    line: 'projection',
    defaults: UNTIL_MEDIUM,
  },
  {
    key: 'beam.steelFill',
    kind: 'beam',
    group: 'Krov',
    label: 'Vyčernění ocelového profilu',
    description:
      'Půdorys a řez: plná výplň průřezu oceli barvou čar (ČSN 01 3420); tovární hrubá a střední podrobnost.',
    views: ['plan', 'section'],
    defaults: UNTIL_MEDIUM,
  },
  {
    key: 'beam.below',
    kind: 'beam',
    group: 'Krov',
    label: 'Vodorovný prvek pod rovinou řezu',
    description: 'Půdorys krovu: pozednice, vaznice, kleštiny a jiné vodorovné prvky – viditelná hrana.',
    views: ['plan'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'beam.belowSloped',
    kind: 'beam',
    group: 'Krov',
    label: 'Šikmý prvek pod rovinou řezu',
    description:
      'Půdorys krovu: krokve, pásky a jiné šikmé prvky tenčí čarou než vodorovné (praxe výkresů krovu).',
    views: ['plan'],
    line: 'layer',
    defaults: ALWAYS,
  },
  {
    key: 'beam.view',
    kind: 'beam',
    group: 'Krov',
    label: 'Hrany trámu v pohledu',
    description: 'Řez a pohled: viditelné hrany prvků krovu za rovinou řezu a na fasádě.',
    views: ['section', 'elevation'],
    line: 'projection',
    defaults: ALWAYS,
  },
  {
    key: 'beam.above',
    kind: 'beam',
    group: 'Krov',
    label: 'Trám nad rovinou řezu',
    description: 'Půdorys: obrys části trámu nad rovinou řezu.',
    views: ['plan'],
    line: 'above',
    defaults: ALWAYS,
  },
  {
    key: 'beam.axis',
    kind: 'beam',
    group: 'Krov',
    label: 'Osa trámu',
    description: 'Půdorys: osa prvku; tovární hodnota jen při jemné podrobnosti.',
    views: ['plan'],
    line: 'axis',
    defaults: FROM.fine,
  },
  {
    key: 'beam.tag',
    kind: 'beam',
    group: 'Krov',
    label: 'Značka prvku krovu (číslo pozice)',
    description:
      'Půdorys a řez: kroužek s číslem pozice prvku krovu (stejné číslo jako v Kusovníku krovu); u sloupku ' +
      'v půdorysu vedle s odkazovou čarou. Zapíná ho výkres Půdorys krovu (roofFrame.drawings).',
    views: ['plan', 'section'],
    defaults: NEVER,
    quick: true,
  },
  {
    key: 'beam.label',
    kind: 'beam',
    group: 'Krov',
    label: 'Popis prvku krovu (název a průřez)',
    description: 'Půdorys a řez: podél prvku název a průřez, např. „krokev 100/160“.',
    views: ['plan', 'section'],
    defaults: NEVER,
    quick: true,
  },
] as const satisfies readonly DrawItem[];
