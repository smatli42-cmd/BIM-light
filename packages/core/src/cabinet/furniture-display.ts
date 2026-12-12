// Sada zobrazení Nábytek (navrh-vykres-interieru 4.3, STAV-interier 5): skupina anotací „Kóty a popisky –
// nábytek“, pravidla „Nábytek – stavba tence“ a „Nábytek – skříně azurově“, kombinace přepisů a vrstev
// a styl Nábytek 1:25 v jemné podrobnosti. Jen data jako Elektro (electro/display.ts) – žádný zvláštní kód
// kresby. V ostatních stylech je skupina anotací nábytku skrytá; v Nábytku naopak společné řezy
// a výškové kóty (rozhodnutí návrhu 4). Stálá id → i pro migraci 91 → 92.
import type { DisplaySettings, Layer, LayerState, Rule, Style } from '../style/types.ts';

export const FURNITURE_DISPLAY = {
  annotations: 'ann-furniture',
  ruleBase: 'rule-furniture-thin',
  ruleCabinets: 'rule-furniture-cyan',
  combo: 'combo-furniture',
  layerCombination: 'lc-furniture',
  style: 'style-furniture',
} as const;
const F = FURNITURE_DISPLAY;

/** Barvy sady (hodnoty pravidel, uživatel je změní v Nastavení zobrazení – základ 30). */
export const FURNITURE_COLORS = { cabinets: '#0096c8', base: '#7a7a7a' } as const;

const RULES: readonly Rule[] = [
  {
    id: F.ruleBase,
    name: 'Nábytek – stavba tence',
    conditions: [
      { property: 'category', op: 'neq', value: 'furniture' },
      { property: 'category', op: 'neq', value: 'room' },
    ],
    effect: { lineColor: FURNITURE_COLORS.base, hatch: 'none', fillColor: null, cutPen: 2 },
  },
  {
    id: F.ruleCabinets,
    name: 'Nábytek – skříně azurově',
    conditions: [{ property: 'category', op: 'eq', value: 'furniture' }],
    effect: { lineColor: FURNITURE_COLORS.cabinets },
  },
];

/** Viditelné vrstvy v Nábytku: modelové, nábytek a Kresba 2D; ostatní anotace (i řezy A–A) skryté. */
export function furnitureLayerStates(layers: Readonly<Record<string, Layer>>): Record<string, LayerState> {
  const states = Object.values(layers).map((l) => {
    const visible = l.kind === 'category' || l.id === F.annotations || l.name === 'Kresba 2D';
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
  // Kóty skříní zapnuté, řez nábytkem tence (pokyn uživatele 2026-12-12), skryté hrany jemně čárkovaně.
  items: {
    'cabinet.viewDims': { visible: true },
    'cabinet.cutBold': { visible: false },
    'cabinet.viewHidden': { visible: true, lineType: 'dashed-fine' },
  },
  defaultScale: 25,
  hatchScale: 1,
  defaultAnnotationLayerId: F.annotations,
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
