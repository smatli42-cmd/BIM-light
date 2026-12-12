// Sada zobrazení Nábytek (navrh-vykres-interieru 4.3, STAV-interier 5): skupina anotací „Kóty a popisky –
// nábytek“, pravidlo „Nábytek – stavba tence“ (stavba šedě; nábytek černě bez pravidla, kóty modře barvou
// kót stylu – pokyn uživatele 2026-12-12), kombinace přepisů a vrstev
// a styl Nábytek 1:25 v jemné podrobnosti. Jen data jako Elektro (electro/display.ts) – žádný zvláštní kód
// kresby. V ostatních stylech je skupina anotací nábytku skrytá; v Nábytku naopak výškové kóty Projektu
// (rozhodnutí návrhu 4); značky řezů vidět (připomínka uživatele 2026-12-12). Stálá id → i pro migraci 92 → 93.
import { SECTION_LAYER } from '../style/presets/defaults.ts';
import type { DisplaySettings, Layer, LayerState, Rule, Style } from '../style/types.ts';

export const FURNITURE_DISPLAY = {
  annotations: 'ann-furniture',
  ruleBase: 'rule-furniture-thin',
  combo: 'combo-furniture',
  layerCombination: 'lc-furniture',
  style: 'style-furniture',
} as const;
const F = FURNITURE_DISPLAY;

/** Barvy sady (hodnoty pravidel, uživatel je změní v Nastavení zobrazení – základ 30). */
export const FURNITURE_COLORS = { base: '#7a7a7a', dimensions: '#1f5fd1' } as const;

const RULES: readonly Rule[] = [
  {
    id: F.ruleBase,
    name: 'Nábytek – stavba tence',
    conditions: [
      { property: 'category', op: 'neq', value: 'furniture' },
      { property: 'category', op: 'neq', value: 'room' },
      // Anotace (text, popiska, kóty) nešednou – barvu mají z vlastního nastavení nebo stylu
      // (připomínka uživatele 2026-12-12: „text … je nastaveny jako sedy“).
      { property: 'category', op: 'neq', value: 'drawing-2d' },
      { property: 'category', op: 'neq', value: 'label' },
      { property: 'category', op: 'neq', value: 'dimension' },
    ],
    effect: { lineColor: FURNITURE_COLORS.base, hatch: 'none', fillColor: null, cutPen: 2 },
  },
];

/**
 * Viditelné vrstvy v Nábytku: modelové, nábytek, Kresba 2D a značky řezů (připomínka uživatele 2026-12-12:
 * „kdyz si nakreslim rez tak jeho znacka neni videt“ – v pohledu je lze skrýt v hladinách); ostatní anotace
 * Projektu (výškové kóty, popisy) skryté.
 */
export function furnitureLayerStates(layers: Readonly<Record<string, Layer>>): Record<string, LayerState> {
  const states = Object.values(layers).map((l) => {
    const visible =
      l.kind === 'category' || l.id === F.annotations || l.id === SECTION_LAYER.id || l.name === 'Kresba 2D';
    return [l.id, { visible, locked: false }] as const;
  });
  return Object.fromEntries(states);
}

/** Tovární styl Nábytek. */
export const FURNITURE_STYLE: Style = {
  id: F.style,
  name: 'Nábytek',
  layerCombinationId: F.layerCombination,
  detail: 'fine',
  overrideCombinationId: F.combo,
  categoryGraphics: {},
  labels: { roomNumber: false, roomName: true, roomArea: false, elevations: true },
  tileJoints: false,
  // Řez nábytkem tence (pokyn uživatele 2026-12-12), skryté hrany jemně čárkovaně; automatické kóty skříní
  // vypnuté jako všude („chci si to okotovat sam“, 2026-12-12).
  items: {
    'cabinet.cutBold': { visible: false },
    'cabinet.viewHidden': { visible: true, lineType: 'dashed-fine' },
  },
  // Kóty modře (pokyn uživatele 2026-12-12: „modre koty nabytku“) – ruční i automatické kóty skříní.
  dimension: { color: FURNITURE_COLORS.dimensions },
  defaultScale: 25,
  hatchScale: 1,
  defaultAnnotationLayerId: F.annotations,
  // Kóty a popisy v řezu do skupiny nábytku (značky řezů jsou v Nábytku vidět – STAV-interier RC 8).
  sectionAnnotationLayerId: F.annotations,
};

/** Doplní sadu Nábytek (nový projekt i migrace 91 → 92); co už v nastavení je, nechá být. */
export function withFurnitureDisplay(d: DisplaySettings): DisplaySettings {
  if (d.layers[F.annotations]) return d;
  const layers: Record<string, Layer> = {
    ...d.layers,
    [F.annotations]: {
      id: F.annotations,
      name: 'Kóty a popisky – nábytek',
      kind: 'annotation',
      categories: [],
    },
  };
  const hidden = { visible: false, locked: false };
  const combos = Object.fromEntries(
    Object.values(d.layerCombinations).map((c) => [
      c.id,
      { ...c, states: { ...c.states, [F.annotations]: hidden } },
    ]),
  );
  const order = Math.max(-1, ...Object.values(d.styles).map((s) => s.order ?? -1)) + 1;
  return {
    ...d,
    layers,
    layerCombinations: {
      ...combos,
      [F.layerCombination]: {
        id: F.layerCombination,
        name: 'Nábytek',
        states: furnitureLayerStates(layers),
      },
    },
    rules: { ...d.rules, ...Object.fromEntries(RULES.map((r) => [r.id, r])) },
    overrideCombinations: {
      ...d.overrideCombinations,
      [F.combo]: { id: F.combo, name: 'Nábytek – stavba tence', ruleIds: RULES.map((r) => r.id) },
    },
    styles: { ...d.styles, [F.style]: { ...FURNITURE_STYLE, order, phaseFilterId: null, presetOf: null } },
  };
}
