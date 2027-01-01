// Sestaví výchozí nastavení zobrazení projektu z předvoleb (vrstvy, pravidla, kombinace, styly, pera).
import type { Id, IdGenerator } from '../../ids/index.ts';
import { defaultLineMeanings } from '../items/meanings.ts';
import { defaultPenTable } from '../pens.ts';
import type { DisplaySettings, Layer, LayerCombination, OverrideCombination, Rule, Style } from '../types.ts';
import {
  BASE_GRAPHICS,
  CATEGORY_GRAPHICS,
  FAR_AREA_GRAPHICS,
  PAPER_SIZES,
  SECTION_LAYER,
  LEVEL_LAYER,
} from './defaults.ts';
import { LAYER_PRESETS } from './layers.ts';
import { COMBO_PRESETS, RULE_PRESETS } from './rules.ts';
import { STYLE_PRESETS, type StylePreset } from './styles.ts';

/** Verze schématu balíčku zobrazení (základ 31). */
export const DISPLAY_SCHEMA_VERSION = 19;

const byId = <T extends { id: Id }>(items: T[]): Record<Id, T> =>
  Object.fromEntries(items.map((i) => [i.id, i]));

function keyMap(
  items: readonly { readonly key: string; readonly id?: string }[],
  newId: IdGenerator,
): (key: string) => Id {
  const map = new Map(items.map((i) => [i.key, i.id ?? newId()]));
  return (key) => {
    const id = map.get(key);
    if (!id) throw new Error(`Předvolba odkazuje na neznámý klíč ${key}`);
    return id;
  };
}

function layerCombination(preset: StylePreset, layers: Layer[], id: Id): LayerCombination {
  const visible = new Set(preset.visibleAnnotations);
  const states = layers.map((l, i) => {
    const key = LAYER_PRESETS[i]?.key ?? '';
    return [l.id, { visible: l.kind === 'category' || visible.has(key), locked: false }] as const;
  });
  return { id, name: preset.name, states: Object.fromEntries(states) };
}

/** Styly z předvoleb; každý dostane vlastní kombinaci vrstev. */
function buildStyles(
  layers: Layer[],
  layerId: (k: string) => Id,
  comboId: (k: string) => Id,
  newId: IdGenerator,
) {
  const layerCombos: LayerCombination[] = [];
  const styles: Style[] = STYLE_PRESETS.map((s) => {
    const combo = layerCombination(s, layers, newId());
    layerCombos.push(combo);
    return {
      id: newId(),
      name: s.name,
      layerCombinationId: combo.id,
      detail: s.detail,
      overrideCombinationId: comboId(s.comboKey),
      categoryGraphics: s.categoryGraphics,
      defaultScale: s.defaultScale,
      hatchScale: 1,
      defaultAnnotationLayerId: layerId(s.defaultAnnotationKey),
    };
  });
  return { styles, layerCombos };
}

export function createDefaultDisplay(newId: IdGenerator): DisplaySettings {
  const layerId = keyMap(
    LAYER_PRESETS.map((l) => ({ key: l.key })),
    newId,
  );
  const ruleId = keyMap(RULE_PRESETS, newId);
  const comboId = keyMap(COMBO_PRESETS, newId);
  const layers: Layer[] = LAYER_PRESETS.map((l) => ({
    id: layerId(l.key),
    name: l.name,
    kind: l.kind,
    categories: l.categories,
    key: l.key,
  }));
  const rules: Rule[] = RULE_PRESETS.map((r) => ({ ...withoutKey(r), id: ruleId(r.key) }));
  const combos: OverrideCombination[] = COMBO_PRESETS.map((c) => ({
    id: comboId(c.key),
    name: c.name,
    ruleIds: c.ruleKeys.map(ruleId),
    ...(c.phase ? { phase: true } : {}),
  }));
  const { styles, layerCombos } = buildStyles(layers, layerId, comboId, newId);
  return withSectionLayer({
    schemaVersion: DISPLAY_SCHEMA_VERSION,
    layers: byId(layers),
    layerCombinations: byId(layerCombos),
    rules: byId(rules),
    overrideCombinations: byId(combos),
    styles: byId(styles),
    penTable: defaultPenTable(),
    baseGraphics: BASE_GRAPHICS,
    lineMeanings: defaultLineMeanings(),
    categoryGraphics: CATEGORY_GRAPHICS,
    paperSizes: PAPER_SIZES,
    farArea: FAR_AREA_GRAPHICS,
    hatches: {},
  });
}

/** Doplní pravidlo a kombinaci „Řezané konstrukce šedě“ do staršího projektu (nový styl z předlohy Studie). */
export function withCutFill(d: DisplaySettings): DisplaySettings {
  const combo = COMBO_PRESETS.find((c) => c.key === 'cut-grey');
  const rule = RULE_PRESETS.find((r) => r.key === 'cut-grey');
  if (
    !combo?.id ||
    !rule?.id ||
    Object.values(d.overrideCombinations).some((c) => c.id === combo.id || c.name === combo.name)
  )
    return d;
  const made = { id: combo.id, name: combo.name, ruleIds: [rule.id] };
  return {
    ...d,
    rules: { ...d.rules, [rule.id]: { ...withoutKey(rule), id: rule.id } },
    overrideCombinations: { ...d.overrideCombinations, [made.id]: made },
  };
}

/**
 * Doplní skupinu anotací „Řezy a pohledy“ (stálé id, aby se nové id ostatních položek neposunula),
 * viditelnou ve všech stylech; i pro migraci starších projektů.
 */
export const withSectionLayer = (d: DisplaySettings): DisplaySettings => withSharedLayer(d, SECTION_LAYER);

/**
 * Doplní skupinu anotací „Výškové kóty“ viditelnou ve všech stylech – jen pro migraci 34 → 35; od
 * rozhodnutí uživatele 2026-11-28 ji nový projekt nemá (výškové kóty patří skupinám stylů, migrace 45 → 46).
 */
export const withLevelLayer = (d: DisplaySettings): DisplaySettings => withSharedLayer(d, LEVEL_LAYER);

function withSharedLayer(d: DisplaySettings, preset: { id: string; name: string }): DisplaySettings {
  if (d.layers[preset.id]) return d;
  const layer: Layer = { ...preset, kind: 'annotation', categories: [] };
  const combos = Object.fromEntries(
    Object.values(d.layerCombinations).map((c) => [
      c.id,
      { ...c, states: { ...c.states, [layer.id]: { visible: true, locked: false } } },
    ]),
  );
  return { ...d, layers: { ...d.layers, [layer.id]: layer }, layerCombinations: combos };
}

function withoutKey<T extends { key: string }>(item: T): Omit<T, 'key'> {
  const { key: _key, ...rest } = item;
  return rest;
}
