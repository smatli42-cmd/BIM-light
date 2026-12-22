// Vestavěné typy popisek (docs/navrh-editor-popisek.md 3.7, názvy podle docs/maketa-editor-popisek.md 3/1).
// Projekt bez vlastní úpravy je má takhle; první změna je zapíše do projektu (registry.ts), aby šly upravit
// i smazat. Vzhled kolečka (velikost, výplň, čára k obrysu) je z náhledu „Popiska nábytku v kolečku“.
import type { Id } from '../ids/index.ts';
import type { LabelTarget, LabelType } from './types.ts';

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
];

export const BUILTIN_DEFAULTS: Readonly<Record<LabelTarget, Id>> = { furniture: 'label-furniture-circle' };

export const builtinLabelType = (id: Id): LabelType | undefined =>
  BUILTIN_LABEL_TYPES.find((t) => t.id === id);
