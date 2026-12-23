// Položky kresby schodiště (návrh nastavení zobrazení 2.2, 2.6; etapa NZ5). Půdorys: čáry pod rovinou řezu, nad
// ní a zakryté, zlom, výstupní čára, popis a čísla stupňů, podlaží nad, sloupky – všechny z významů čar
// „Schodiště a zábradlí…“ (tenké, pokyn uživatele 2026-12-09). Řez a pohled: solid-items.ts. Tovární hodnoty =
// kresba před NZ5 (značka podle ČSN 01 3420); velikosti značek jsou mm na papíře (základ 29).
import { ALWAYS, FROM, sameIn, UNTIL_MEDIUM, type DrawItem } from '../style/items/types.ts';
import { solidItems } from './solid-items.ts';

const GROUP = 'Schodiště a zábradlí';
const base = { kind: 'stair', group: GROUP, views: ['plan'] } as const;
const mark = (label: string, description: string) =>
  ({ label, description, type: 'number', min: 0, max: 20 }) as const;

/** Čáry stupňů a konstrukce. */
const LINES = [
  {
    ...base,
    key: 'stair.lines',
    label: 'Schodiště pod rovinou řezu',
    description: 'Půdorys: stupně, obrys a konstrukce (i celé schodiště v podlaží nad).',
    line: 'stairs',
    defaults: ALWAYS,
  },
  {
    ...base,
    key: 'stair.above',
    label: 'Schodiště nad rovinou řezu',
    description: 'Půdorys: stupně, obrys a konstrukce ramene nad zlomem (nad rovinou řezu).',
    line: 'stairsAbove',
    defaults: ALWAYS,
  },
  {
    ...base,
    key: 'stair.hidden',
    label: 'Zakrytá konstrukce schodiště',
    description:
      'Půdorys: schodnice a nosníky zakryté stupni (tovární od střední podrobnosti; v jemné oba líce).',
    line: 'stairsHidden',
    defaults: {
      coarse: { visible: false, options: { form: 'axis' } },
      medium: { visible: true, options: { form: 'axis' } },
      fine: { visible: true, options: { form: 'faces' } },
    },
    options: {
      form: {
        label: 'Schodnice pod stupni',
        description: 'U typu se skladbou: axis = jedna čára v ose, faces = oba líce. Jinak vždy oba líce.',
        enum: ['axis', 'faces'],
        names: { axis: 'osa', faces: 'oba líce' },
      },
    },
  },
  {
    ...base,
    key: 'stair.nosing',
    label: 'Boční přesah stupnic',
    description:
      'Půdorys: okraj stupnice přesahující rameno do strany, čarou schodiště (tovární od střední podrobnosti).',
    defaults: FROM.medium,
  },
  {
    ...base,
    key: 'stair.upper',
    label: 'Schodiště v podlaží nad',
    description:
      'Půdorys podlaží, do kterého schodiště vede: celé schodiště, nebo jen část nad zlomem. Skryté = ' +
      'schodiště ani zábradlí na něm se v podlaží nad nekreslí.',
    defaults: sameIn({ visible: true, options: { extent: 'whole' } }),
    options: {
      extent: {
        label: 'Rozsah',
        description:
          'whole = celé schodiště plně; fromBreak = jen část nad zlomem podlaží nástupu, se zlomem (Archicad ' +
          '„od zlomu výš“).',
        enum: ['whole', 'fromBreak'],
        names: { whole: 'celé schodiště', fromBreak: 'jen od zlomu výš' },
      },
    },
  },
] as const satisfies readonly DrawItem[];

/** Půdorysná značka: zlom, výstupní čára, popis a čísla (navrh-schodiste-2 část 5.1, U2, E8). */
const SYMBOL = [
  {
    ...base,
    key: 'stair.breakLine',
    label: 'Zlom schodiště',
    description:
      'Půdorys: čára zlomu v rovině řezu. Tvar může určit i typ schodiště (Kresba v půdorysu › Čára řezu); ' +
      'skrytý zlom se nekreslí ani pak.',
    line: 'stairs',
    defaults: sameIn({ visible: true, options: { shape: 'zigzag', size: 1.5, gap: 1 } }),
    options: {
      shape: {
        label: 'Tvar zlomu',
        description:
          'zigzag = jedna tenká čára se zalomením (ČSN 01 3420), double = dvojitá šikmá, single = jednoduchá šikmá.',
        enum: ['zigzag', 'double', 'single'],
        names: { zigzag: 'čára se zalomením (ČSN)', double: 'dvojitá šikmá', single: 'jednoduchá' },
      },
      size: mark(
        'Velikost zalomení (mm)',
        'O kolik zalomení vybočí z čáry na každou stranu (mm na papíře; nejvýš čtvrtina šířky ramene).',
      ),
      gap: mark('Mezera dvojité čáry (mm)', 'Vzdálenost čar dvojitého zlomu (mm na papíře).'),
    },
  },
  {
    ...base,
    key: 'stair.walkLine',
    label: 'Výstupní čára schodiště',
    description:
      'Půdorys: čára výstupu s kroužkem na nástupní a šipkou na výstupní hraně. Skrytá = nekreslí se ani část ' +
      'nad rovinou řezu.',
    line: 'stairs',
    defaults: sameIn({ visible: true, options: { overLanding: false, circle: 2, arrow: 3 } }),
    options: {
      overLanding: {
        label: 'I přes podestu',
        description:
          'Jedna čára za celé schodiště s jedním kroužkem a šipkou; výchozí každé rameno zvlášť (ČSN).',
        type: 'boolean',
      },
      circle: mark('Průměr kroužku (mm)', 'Kroužek na nástupní hraně (mm na papíře); 0 = bez kroužku.'),
      arrow: mark('Délka šipky (mm)', 'Šipka na výstupní hraně (mm na papíře); 0 = bez šipky.'),
    },
  },
  {
    ...base,
    key: 'stair.walkLineAbove',
    label: 'Výstupní čára nad rovinou řezu',
    description: 'Půdorys: výstupní čára, kroužek a šipka na části ramene nad zlomem.',
    line: 'stairsAbove',
    defaults: ALWAYS,
  },
  {
    ...base,
    key: 'stair.label',
    label: 'Popis schodiště v půdorysu',
    description:
      'Půdorys: počet × výška × šířka stupňů nad výstupní čarou, v podlaží nad ne (tovární od střední podrobnosti).',
    defaults: {
      coarse: { visible: false, options: { content: 'flights' } },
      medium: { visible: true, options: { content: 'flights' } },
      fine: { visible: true, options: { content: 'flights' } },
    },
    options: {
      content: {
        label: 'Popis',
        description: 'flights = n × h × b u každého ramene (ČSN 01 3420), whole = jeden za celé schodiště.',
        enum: ['flights', 'whole'],
        names: { flights: 'po ramenech n × h × b (ČSN)', whole: 'jeden za schodiště' },
      },
    },
  },
  {
    ...base,
    key: 'stair.numbers',
    label: 'Čísla stupňů',
    description: 'Půdorys: čísla stupňů vedle výstupní čáry (tovární od střední podrobnosti).',
    defaults: {
      coarse: { visible: false, options: { which: 'ends', numbering: 'building' } },
      medium: { visible: true, options: { which: 'ends', numbering: 'building' } },
      fine: { visible: true, options: { which: 'ends', numbering: 'building' } },
    },
    options: {
      which: {
        label: 'Které stupně',
        description: 'ends = první a poslední stupeň ramene (ČSN 01 3420), all = všechny.',
        enum: ['ends', 'all'],
        names: { ends: 'první a poslední v rameni (ČSN)', all: 'všechny' },
      },
      numbering: {
        label: 'Číslování',
        description:
          'building = průběžně od nejnižšího podlaží, schodiště nad sebou navazují (ČSN); stair = každé od 1.',
        enum: ['building', 'stair'],
        names: { building: 'průběžně od nejnižšího podlaží (ČSN)', stair: 'každé schodiště od 1' },
      },
    },
  },
] as const satisfies readonly DrawItem[];

const SUPPORTS = [
  {
    ...base,
    key: 'stair.supportHidden',
    label: 'Sloupky a patky pod schodištěm',
    description:
      'Půdorys: sloupek pod podestou a patky pod rovinou řezu, zakryté schodištěm (od střední podrobnosti).',
    line: 'stairsHidden',
    defaults: FROM.medium,
  },
  {
    ...base,
    key: 'stair.supportAbove',
    label: 'Sloupky nad rovinou řezu',
    description: 'Půdorys: sloupek pod podestou, který začíná nad rovinou řezu (od střední podrobnosti).',
    line: 'stairsAbove',
    defaults: FROM.medium,
  },
  {
    ...base,
    key: 'stair.supportCut',
    label: 'Sloupek proříznutý rovinou řezu',
    description: 'Půdorys: obrys sloupku pod podestou v rovině řezu.',
    line: 'stairs',
    defaults: ALWAYS,
  },
  {
    ...base,
    key: 'stair.supportFill',
    label: 'Vyčernění proříznutého sloupku',
    description:
      'Půdorys: plná výplň sloupku barvou čar (průřezy kovů, ČSN 01 3420); tovární hrubá a střední podrobnost.',
    defaults: UNTIL_MEDIUM,
  },
  {
    ...base,
    key: 'stair.supportHatch',
    label: 'Šrafa proříznutého sloupku',
    description: 'Půdorys: šrafa materiálu sloupku v rovině řezu; tovární jen jemná podrobnost.',
    defaults: FROM.fine,
    alsoIn: ['Šrafy'],
  },
] as const satisfies readonly DrawItem[];

export const STAIR_ITEMS = [
  ...LINES,
  ...SYMBOL,
  ...SUPPORTS,
  ...solidItems('stair', { group: GROUP, of: 'schodiště' }),
  {
    kind: 'stair',
    group: GROUP,
    key: 'stair.sectionLabel',
    label: 'Popis ramen v řezu',
    description:
      'Řez: počet × výška × šířka stupňů podél sklonu ramene (ČSN 01 3420; tovární od střední podrobnosti).',
    views: ['section'],
    defaults: FROM.medium,
  },
] as const satisfies readonly DrawItem[];
