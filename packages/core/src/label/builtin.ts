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
];

export const BUILTIN_DEFAULTS: Readonly<Record<LabelSpot, Id>> = {
  furniture: 'label-furniture-circle',
  'window.tag': 'label-window-circle',
  'door.tag': 'label-door-circle',
  'door.label': 'label-door-size',
  wall: 'label-wall-mark',
};

/** Předloha nového typu: kolečko téhož druhu prvku. */
export const NEW_TYPE_BASE = {
  furniture: 'label-furniture-circle',
  window: 'label-window-circle',
  door: 'label-door-circle',
  wall: 'label-wall-mark',
} as const;

export const builtinLabelType = (id: Id): LabelType | undefined =>
  BUILTIN_LABEL_TYPES.find((t) => t.id === id);
