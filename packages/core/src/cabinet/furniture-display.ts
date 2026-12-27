// Sada zobrazení Nábytek (navrh-vykres-interieru 4.3, STAV-interier 5): skupina anotací „Kóty a popisky –
// nábytek“, stavba šedě stavem Šedá vrstev (H1b; nábytek černě, kóty modře barvou kót stylu – pokyn
// uživatele 2026-12-12), kombinace přepisů (bez pravidel) a vrstev
// a styl Nábytek 1:25 v jemné podrobnosti. Jen data jako Elektro (electro/display.ts) – žádný zvláštní kód
// kresby. V ostatních stylech je skupina anotací nábytku skrytá; v Nábytku naopak výškové kóty Projektu
// (rozhodnutí návrhu 4); značky řezů vidět (připomínka uživatele 2026-12-12). Stálá id → i pro migraci 92 → 93.
import { SECTION_LAYER } from '../style/presets/defaults.ts';
import { halftoneLayerIds } from '../style/presets/set-halftone.ts';
import type { DisplaySettings, HalftoneLook, Layer, LayerState, Style } from '../style/types.ts';

export const FURNITURE_DISPLAY = {
  annotations: 'ann-furniture',
  combo: 'combo-furniture',
  layerCombination: 'lc-furniture',
  style: 'style-furniture',
} as const;
const F = FURNITURE_DISPLAY;

/** Barvy sady (hodnoty pravidel, uživatel je změní v Nastavení zobrazení – základ 30). */
export const FURNITURE_COLORS = { base: '#7a7a7a', dimensions: '#1f5fd1' } as const;

/**
 * Vzhled šedé v Nábytku (dřív pravidlo „Nábytek – stavba tence“): stavba šedě bez šraf a výplně, tenký
 * obrys řezu. Šedé jsou vrstvy v kombinaci Nábytek (H1b, `style/presets/set-halftone.ts`): model kromě
 * Nábytku a Místností a Značky řezů; anotace (texty, popisky, kóty) nešednou (připomínka 2026-12-12).
 */
export const FURNITURE_HALFTONE: HalftoneLook = {
  blend: 50,
  effect: { lineColor: FURNITURE_COLORS.base, hatch: 'none', fillColor: null, cutPen: 2 },
};

/**
 * Viditelné vrstvy v Nábytku: modelové, nábytek, Kresba 2D a značky řezů (připomínka uživatele 2026-12-12:
 * „kdyz si nakreslim rez tak jeho znacka neni videt“ – v pohledu je lze skrýt v hladinách); ostatní anotace
 * Projektu (výškové kóty, popisy) skryté.
 */
export function furnitureLayerStates(layers: Readonly<Record<string, Layer>>): Record<string, LayerState> {
  const grey = new Set(halftoneLayerIds(layers, 'furniture'));
  const states = Object.values(layers).map((l) => {
    const visible =
      l.kind === 'category' || l.id === F.annotations || l.id === SECTION_LAYER.id || l.name === 'Kresba 2D';
    return [l.id, { visible, locked: false, ...(grey.has(l.id) ? { halftone: true } : {}) }] as const;
  });
  return Object.fromEntries(states);
}

/** Kóty modře (pokyn uživatele 2026-12-12: „modre koty nabytku“) – ruční, výškové i automatické kóty skříní. */
const BLUE = { color: FURNITURE_COLORS.dimensions } as const;
const BLUE_DIMENSIONS = {
  'dimension.line': BLUE,
  'dimension.extension': BLUE,
  'dimension.marker': BLUE,
  'dimension.text': BLUE,
  'levelDim.mark': BLUE,
  'levelDim.text': BLUE,
} as const;

/** Tovární styl Nábytek. */
export const FURNITURE_STYLE: Style = {
  id: F.style,
  name: 'Nábytek',
  layerCombinationId: F.layerCombination,
  detail: 'fine',
  overrideCombinationId: F.combo,
  categoryGraphics: {},
  tileJoints: false,
  // Řez nábytkem tlustě jako všude (uživatel 2026-12-27 „Ano, tlustý“, dřív tence): položka cabinet.cutBold tu
  // není. Skryté hrany jemně čárkovaně; automatické kóty skříní vypnuté („chci si to okotovat sam“, 2026-12-12).
  items: {
    'cabinet.viewHidden': { visible: true, lineType: 'dashed-fine' },
    'room.stamp': { options: { fields: ['name'] } },
    ...BLUE_DIMENSIONS,
  },
  defaultScale: 25,
  hatchScale: 1,
  defaultAnnotationLayerId: F.annotations,
  halftone: FURNITURE_HALFTONE,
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
    overrideCombinations: {
      ...d.overrideCombinations,
      [F.combo]: { id: F.combo, name: 'Nábytek', ruleIds: [] },
    },
    styles: { ...d.styles, [F.style]: { ...FURNITURE_STYLE, order, phaseFilterId: null, presetOf: null } },
  };
}
