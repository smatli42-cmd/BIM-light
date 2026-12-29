// Vestavěné typy popisek (docs/navrh-editor-popisek.md 3.7, názvy podle docs/maketa-editor-popisek.md 3/1).
// Projekt bez vlastní úpravy je má takhle; první změna je zapíše do projektu (registry.ts), aby šly upravit
// i smazat. Vzhled kolečka (velikost, výplň, čára k obrysu) je z náhledu „Popiska nábytku v kolečku“.
import type { Id } from '../ids/index.ts';
import type { LabelSpot, LabelType } from './types.ts';

const MARK = { parts: [{ field: 'mark' }] } as const;

const BASE: Omit<LabelType, 'id' | 'name'> = {
  target: 'furniture',
  rows: [MARK],
  lineAfter: null,
  empty: 'skip',
  shape: { kind: 'circle', fill: 'paper', long: 'oval' },
  // Průměr jako kroužek popisky okna O01: 3,2 × výška písma 2,5 mm.
  size: { mm: 8, ratio: 3.2 },
  text: { font: null, height: null, bold: false, italic: false, color: null },
  pen: null,
  leader: { show: 'auto', path: 'straight', end: 'none' },
};

/** Základy (docs/maketa-zaklady.md V1): polička s tečkou v pasu, písmo 2,8 mm. */
const FOOTING: Omit<LabelType, 'id' | 'name'> = {
  ...BASE,
  target: 'footing',
  shape: { kind: 'shelf', fill: null, long: 'oval' },
  size: { mm: 8, ratio: 3.2 },
  leader: { show: 'auto', path: 'straight', end: 'dot' },
};

/** Kolečko okna a dveří: označení kusu, bez výplně (kresba 2026-11-30). */
const OPENING: Omit<LabelType, 'id' | 'name'> = {
  ...BASE,
  rows: [{ parts: [{ field: 'tag' }] }],
  shape: { ...BASE.shape, fill: null },
};

export const BUILTIN_LABEL_TYPES: readonly LabelType[] = [
  { ...BASE, id: 'label-furniture-circle', name: 'Kolečko' },
  {
    ...BASE,
    id: 'label-furniture-size',
    name: 'Kolečko a rozměr',
    rows: [MARK, { parts: [{ field: 'width' }, { text: ' × ' }, { field: 'depth' }], place: 'below' }],
  },
  {
    ...BASE,
    id: 'label-furniture-text',
    name: 'Text s čarou',
    shape: { ...BASE.shape, kind: 'shelf', fill: null },
    leader: { ...BASE.leader, end: 'dot' },
  },
  { ...OPENING, id: 'label-window-circle', name: 'Kolečko', target: 'window' },
  { ...OPENING, id: 'label-door-circle', name: 'Kolečko', target: 'door' },
  {
    ...OPENING,
    id: 'label-door-size',
    name: 'Šířka / výška',
    target: 'door',
    rows: [{ parts: [{ field: 'passage' }] }, { parts: [{ field: 'height' }] }],
    lineAfter: 1,
    shape: { ...OPENING.shape, kind: 'shelf' },
    leader: { ...BASE.leader, show: 'off' },
  },
  {
    // Kroužek S1 (plán stěn Z8): průměr 2,5 × výška písma, sedí u líce, proto bez čáry.
    ...OPENING,
    id: 'label-wall-mark',
    name: 'Značka typu',
    target: 'wall',
    rows: [MARK],
    size: { mm: 6.25, ratio: 2.5 },
    leader: { ...BASE.leader, show: 'off' },
  },
  {
    ...FOOTING,
    id: 'label-footing-text',
    name: 'Popis základu',
    rows: [
      {
        parts: [
          { field: 'mark' },
          { field: 'element', prefix: ' ' },
          { field: 'size', prefix: ' ' },
          { field: 'strength', prefix: ', ' },
        ],
      },
      {
        parts: [{ field: 'formwork' }, { field: 'pieces', suffix: ' ks' }, { field: 'posts', prefix: ', ' }],
      },
    ],
  },
  {
    // Dvojitý rámeček: nahoře vrch základu, dole základová spára.
    ...FOOTING,
    id: 'label-footing-level',
    name: 'Výšky základu',
    rows: [{ parts: [{ field: 'top' }] }, { parts: [{ field: 'bottom' }] }],
    lineAfter: 1,
    shape: { kind: 'rect', fill: 'paper', long: 'oval' },
    size: { mm: 4, ratio: 1.6 },
  },
  {
    ...FOOTING,
    id: 'label-footing-earth',
    name: 'Zemnicí pásek',
    rows: [
      { parts: [{ text: 'zemnicí pásek ' }, { field: 'earth' }] },
      { parts: [{ text: 'v pasu' }, { field: 'earthOutlets', prefix: ', ' }] },
    ],
  },
  {
    // Štítek WC1 podle makety zařizovacích předmětů: rámeček před předmětem, čáru nepotřebuje.
    ...BASE,
    id: 'label-fixture-mark',
    name: 'Štítek',
    target: 'fixture',
    shape: { ...BASE.shape, kind: 'rect' },
    // Písmo 2 mm, menší než kóty, aby se štítek vešel i mezi předměty malé koupelny.
    size: { mm: 4, ratio: 2 },
    leader: { ...BASE.leader, show: 'off' },
  },
];

export const BUILTIN_DEFAULTS: Readonly<Record<LabelSpot, Id>> = {
  furniture: 'label-furniture-circle',
  'window.tag': 'label-window-circle',
  'door.tag': 'label-door-circle',
  'door.label': 'label-door-size',
  wall: 'label-wall-mark',
  footing: 'label-footing-text',
  'footing.level': 'label-footing-level',
  'footing.earth': 'label-footing-earth',
  fixture: 'label-fixture-mark',
};

/** Předloha nového typu: kolečko téhož druhu prvku. */
export const NEW_TYPE_BASE = {
  furniture: 'label-furniture-circle',
  window: 'label-window-circle',
  door: 'label-door-circle',
  wall: 'label-wall-mark',
  footing: 'label-footing-text',
  fixture: 'label-fixture-mark',
} as const;

export const builtinLabelType = (id: Id): LabelType | undefined =>
  BUILTIN_LABEL_TYPES.find((t) => t.id === id);
