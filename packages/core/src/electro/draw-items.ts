// Položky kresby elektro (návrh nastavení zobrazení 2.5, 2.6; navrh-jednotny-predmet J4, Rozhodl Code 8): značka,
// označení (okruh), výška, odkazová čára, vnitřní značka a líc stěny u rozvaděče a přístroje v nábytku. Pero, barvu
// a typ čáry dává skupina legendy (grafika prvku), dokud je nemá položka. Tovární hodnoty = dnešní kresba: hrubá
// podrobnost (Studie) jen značka.
import { fontOption, fromMedium, paperSize } from '../style/items/paper-option.ts';
import { ALWAYS, FROM, sameIn, type DrawItem } from '../style/items/types.ts';
import { DEFAULT_ELECTRO_TEXT, DEFAULT_SYMBOL_SIZE } from './types.ts';

const base = { kind: 'electro', group: 'Elektro', views: ['plan'] } as const;

const TEXT = {
  size: paperSize('Výška textu (mm)', 'Výška textu (mm na papíře).', [1, 10], ['electroText']),
  font: fontOption(),
} as const;
const text = { size: DEFAULT_ELECTRO_TEXT, font: '' };

export const ELECTRO_DRAW_ITEMS = [
  {
    ...base,
    key: 'electro.symbol',
    label: 'Elektro značka',
    description: 'Půdorys: značka přístroje podle typu. Vlastní velikost jednoho prvku má přednost.',
    line: 'projection',
    defaults: sameIn({ visible: true, options: { size: DEFAULT_SYMBOL_SIZE } }),
    options: {
      size: paperSize('Velikost (mm)', 'Velikost značky (mm na papíře).', [1, 20], ['electroSymbol']),
    },
  },
  {
    ...base,
    key: 'electro.mark',
    label: 'Označení přístroje (okruh)',
    description: 'Půdorys: označení u značky, například číslo okruhu (tovární od střední podrobnosti).',
    line: 'projection',
    defaults: fromMedium(text),
    options: TEXT,
  },
  {
    ...base,
    key: 'electro.height',
    label: 'Výška přístroje',
    description:
      'Půdorys: výška nad podlahou u značky („+1150“), jen když se liší od výchozí výšky typu (tovární od střední ' +
      'podrobnosti).',
    line: 'projection',
    defaults: fromMedium(text),
    options: TEXT,
  },
  {
    ...base,
    key: 'electro.leader',
    label: 'Odkaz posunuté značky',
    description: 'Půdorys: čára od místa osazení k posunuté značce (tovární od střední podrobnosti).',
    line: 'layer',
    defaults: FROM.medium,
  },
  {
    ...base,
    key: 'electro.boardMark',
    label: 'Vnitřní značka rozvaděče',
    description:
      'Půdorys: výplň a čáry uvnitř obrysu rozvaděče podle druhu (tovární od střední podrobnosti). Čáru má podle ' +
      'elektro značky.',
    defaults: FROM.medium,
  },
  {
    ...base,
    key: 'electro.boardFace',
    label: 'Líc stěny přes rozvaděč',
    description:
      'Půdorys: čára líce stěny přes zapuštěný rozvaděč (tovární v jemné podrobnosti). Čáru má podle elektro značky.',
    defaults: FROM.fine,
  },
  {
    ...base,
    key: 'electro.inFurniture',
    label: 'Přístroje v nábytku',
    description:
      'Půdorys: elektro značka předmětu s elektro typem (blok zásuvek v desce stolu, zásuvka ve skříňce). ' +
      'Skrytím zůstanou jen přístroje na stěně a na stropě; legenda je počítá dál (filtr withoutFurniture).',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
