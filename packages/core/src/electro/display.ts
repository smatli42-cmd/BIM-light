// Sada zobrazení Elektro (koncepce 4, katalog pohledů: tabulka Studie / Projekt / Elektro): vrstva Elektro,
// skupina anotací elektro, kombinace přepisů „Elektro“ (bez pravidel) a styl Elektro 1:50. Stavba šedě
// = stav Šedá vrstev v kombinaci vrstev (etapa H1b, `style/presets/set-halftone.ts`) se vzhledem šedé stylu.
// Ve Studii a Projektu je vrstva Elektro skrytá. Stálá id → i pro migraci.
import { ELECTRO_RULE_V37, electroCombinationV37, electroComboV37, electroStyleV37 } from './display-v37.ts';
import { halftoneLayerIds } from '../style/presets/set-halftone.ts';
import type {
  DisplaySettings,
  HalftoneLook,
  Layer,
  LayerCombination,
  LayerState,
  Style,
} from '../style/types.ts';
import { DEFAULT_ELECTRO_TEXT, DEFAULT_SYMBOL_SIZE } from './types.ts';

export const ELECTRO_DISPLAY = {
  layer: 'layer-electro',
  annotations: 'ann-electro',
  combo: 'combo-electro',
  layerCombination: 'lc-electro',
  style: 'style-electro',
} as const;
const E = ELECTRO_DISPLAY;

/** Šedá podkladu (stavba v Elektru): čáry, výplň řezu bez šraf. */
export const ELECTRO_BASE_GREY = { lineColor: '#9a9a9a', fillColor: '#ececec' } as const;

/** Vzhled šedé v Elektru (dřív pravidlo „Elektro – stavba šedě“): šedá výplň bez šraf, slabší obrys řezu. */
export const ELECTRO_HALFTONE: HalftoneLook = {
  blend: 50,
  effect: { ...ELECTRO_BASE_GREY, hatch: 'none', cutPen: 3 },
};

/**
 * Viditelné skupiny anotací v Elektru: kresba 2D, elektro a společné (řezy, výškové kóty); kategorie kromě
 * Elektra a Místností šedě (H1b).
 */
export function electroLayerStates(layers: Readonly<Record<string, Layer>>): Record<string, LayerState> {
  const shared = new Set<string>([E.annotations, 'ann-sections', 'ann-levels']);
  const grey = new Set(halftoneLayerIds(layers, 'electro'));
  const states = Object.values(layers).map((l) => {
    const visible = l.kind === 'category' || shared.has(l.id) || l.name === 'Kresba 2D';
    return [l.id, { visible, locked: false, ...(grey.has(l.id) ? { halftone: true } : {}) }] as const;
  });
  return Object.fromEntries(states);
}

function electroCombination(layers: Record<string, Layer>): LayerCombination {
  return { id: E.layerCombination, name: 'Elektro', states: electroLayerStates(layers) };
}

/** Položky povrchových šraf vypnuté (styl Elektro). */
export const SURFACE_PATTERNS_OFF = {
  'wall.surfacePattern': { visible: false },
  'roof.surfacePattern': { visible: false },
  'slab.surfacePattern': { visible: false },
} as const;

/** Tovární styl Elektro (i předloha nového stylu, návrh šablon a pohledů 2.2). */
export const ELECTRO_STYLE: Style = {
  id: E.style,
  name: 'Elektro',
  layerCombinationId: E.layerCombination,
  detail: 'medium',
  overrideCombinationId: E.combo,
  categoryGraphics: {},
  labels: {
    roomNumber: true,
    roomName: true,
    roomArea: false,
    elevations: true,
    electroMarks: true,
    electroHeights: true,
  },
  tileJoints: false,
  // Povrchové šrafy (navrh-povrchove-srafy, Rozhodl Code 10): Elektro je nekreslí, jde zapnout.
  items: SURFACE_PATTERNS_OFF,
  defaultScale: 50,
  hatchScale: 1,
  defaultAnnotationLayerId: E.annotations,
  halftone: ELECTRO_HALFTONE,
};

/**
 * Doplní sadu Elektro (nový projekt i migrace); co už v nastavení je, nechá být. `frozen` = migrace 36 → 37:
 * sada tehdejšího tvaru (display-v37.ts), aby starý krok dával stejný výsledek (revize 03-3).
 */
export function withElectroDisplay(d: DisplaySettings, frozen = false): DisplaySettings {
  if (d.layers[E.layer]) return d;
  const layers: Record<string, Layer> = {
    ...d.layers,
    [E.layer]: { id: E.layer, name: 'Elektro', kind: 'category', categories: ['electrical'] },
    [E.annotations]: {
      id: E.annotations,
      name: 'Kóty a popisky – elektro',
      kind: 'annotation',
      categories: [],
    },
  };
  const hidden = { visible: false, locked: false };
  const combos = Object.fromEntries(
    Object.values(d.layerCombinations).map((c) => [
      c.id,
      { ...c, states: { ...c.states, [E.layer]: hidden, [E.annotations]: hidden } },
    ]),
  );
  const cg = d.categoryGraphics;
  const lc = electroCombination(layers);
  return {
    ...d,
    layers,
    layerCombinations: { ...combos, [E.layerCombination]: frozen ? electroCombinationV37(lc) : lc },
    ...(frozen ? { rules: { ...d.rules, [ELECTRO_RULE_V37.id]: ELECTRO_RULE_V37 } } : {}),
    overrideCombinations: {
      ...d.overrideCombinations,
      [E.combo]: frozen ? electroComboV37(E.combo) : { id: E.combo, name: 'Elektro', ruleIds: [] },
    },
    styles: { ...d.styles, [E.style]: frozen ? electroStyleV37(ELECTRO_STYLE) : ELECTRO_STYLE },
    categoryGraphics: { ...cg, electrical: cg.electrical ?? { projectionPen: 2, cutPen: 2 } },
    paperSizes: {
      ...d.paperSizes,
      electroSymbol: d.paperSizes.electroSymbol ?? DEFAULT_SYMBOL_SIZE,
      electroText: d.paperSizes.electroText ?? DEFAULT_ELECTRO_TEXT,
    },
  };
}
