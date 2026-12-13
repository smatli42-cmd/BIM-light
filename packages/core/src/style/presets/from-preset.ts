// Nový styl z tovární předlohy (návrh šablon a pohledů 2.2, SP1): Studie / Projekt / Elektro jsou obyčejné
// styly projektu, které jde upravit i smazat; předlohy zůstávají v programu a nový styl z nich vznikne
// nad vrstvami a kombinacemi přepisů tohoto projektu (vrstvy se párují podle názvu, protože id vrstev
// má každý projekt jiná). Prázdná předloha = vše vidět, bez přepisů a úprav, střední podrobnost, 1:50.
import { ELECTRO_DISPLAY, ELECTRO_STYLE, electroLayerStates } from '../../electro/display.ts';
import type { Id } from '../../ids/index.ts';
import { dimensionDefaults } from '../dimension-settings.ts';
import { DEFAULT_DRAWING_FONT } from '../drawing-font.ts';
import type {
  DisplaySettings,
  Layer,
  LayerCombination,
  LayerState,
  Style,
  StylePresetKey,
} from '../types.ts';
import { LAYER_PRESETS } from './layers.ts';
import { COARSE_WALLS, treeDefaultHidden } from './layer-tree.ts';
import { COMBO_PRESETS } from './rules.ts';
import { STYLE_PRESETS, type StylePreset } from './styles.ts';

export type NewStylePreset = StylePresetKey | 'empty';
export const NEW_STYLE_PRESETS = ['study', 'project', 'electro', 'empty'] as const;

/** Skupiny anotací viditelné ve všech předlohách (řezy a pohledy, dřívější výškové kóty). */
const SHARED = new Set<string>(['ann-sections', 'ann-levels']);

const layerKey = (l: Layer): string | undefined => LAYER_PRESETS.find((p) => p.name === l.name)?.key;

function presetStates(d: DisplaySettings, p: StylePreset): Record<Id, LayerState> {
  const shown = new Set(p.visibleAnnotations);
  const electro = new Set<string>([ELECTRO_DISPLAY.layer, ELECTRO_DISPLAY.annotations]);
  const visible = (l: Layer) =>
    !electro.has(l.id) && (l.kind === 'category' || SHARED.has(l.id) || shown.has(layerKey(l) ?? ''));
  return Object.fromEntries(
    Object.values(d.layers).map((l) => [l.id, { visible: visible(l), locked: false }]),
  );
}

/** Kombinace přepisů podle klíče předvolby (podle názvu), jinak první bez fáze. */
function overrideCombo(d: DisplaySettings, key: string): Id {
  const name = COMBO_PRESETS.find((c) => c.key === key)?.name;
  const list = Object.values(d.overrideCombinations);
  const found = list.find((c) => c.name === name) ?? list.find((c) => !c.phase) ?? list[0];
  if (!found) throw new Error('Projekt nemá kombinaci přepisů');
  return found.id;
}

function annotationLayer(d: DisplaySettings, key: string): Id {
  const list = Object.values(d.layers).filter((l) => l.kind === 'annotation');
  const found = list.find((l) => layerKey(l) === key) ?? list[0];
  if (!found) throw new Error('Projekt nemá skupinu anotací');
  return found.id;
}

/** Styl (bez id, názvu a kombinace vrstev) a stavy vrstev nové kombinace z předlohy. */
function presetParts(d: DisplaySettings, preset: NewStylePreset) {
  const common = {
    dimension: dimensionDefaults(d.paperSizes),
    drawingFont: DEFAULT_DRAWING_FONT,
    hatchScale: 1,
  };
  if (preset === 'electro') {
    const { id: _i, name: _n, layerCombinationId: _l, ...rest } = ELECTRO_STYLE;
    const combo = d.overrideCombinations[ELECTRO_DISPLAY.combo]
      ? ELECTRO_DISPLAY.combo
      : overrideCombo(d, 'none');
    return {
      style: { ...common, ...rest, categoryDetail: COARSE_WALLS, overrideCombinationId: combo },
      states: electroLayerStates(d.layers),
    };
  }
  const p = STYLE_PRESETS.find((x) => x.key === (preset === 'empty' ? 'project' : preset));
  if (!p) throw new Error(`Neznámá předloha ${preset}`);
  const empty = preset === 'empty';
  const all = Object.fromEntries(Object.keys(d.layers).map((id) => [id, { visible: true, locked: false }]));
  const style = {
    ...common,
    detail: p.detail,
    overrideCombinationId: overrideCombo(d, empty ? 'none' : p.comboKey),
    categoryGraphics: empty ? {} : p.categoryGraphics,
    labels: p.labels,
    defaultScale: p.defaultScale,
    defaultAnnotationLayerId: annotationLayer(d, p.defaultAnnotationKey),
  };
  return { style, states: empty ? all : presetStates(d, p) };
}

/** Nový styl z předlohy s vlastní kombinací vrstev pojmenovanou jako styl. */
export function styleFromPreset(
  d: DisplaySettings,
  preset: NewStylePreset,
  ids: { style: Id; combo: Id },
  name: string,
): { style: Style; combo: LayerCombination } {
  const { style, states } = presetParts(d, preset);
  // Strom vrstev: předlohy ukazují jen stavební řezy (navrh-hladiny-kategorie, H1); prázdná vše.
  const hidden = preset === 'empty' ? [] : treeDefaultHidden(ids.combo).filter((id) => d.layers[id]);
  const off = Object.fromEntries(hidden.map((id) => [id, { visible: false, locked: false }]));
  const combo: LayerCombination = { id: ids.combo, name, states: { ...states, ...off } };
  const presetOf = preset === 'empty' ? null : preset;
  return {
    style: { ...style, id: ids.style, name, layerCombinationId: combo.id, phaseFilterId: null, presetOf },
    combo,
  };
}
