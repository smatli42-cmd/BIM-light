// Příkazy nad nastavením zobrazení: Uložit jako styl, import balíčku, tabulka per, měřítko šraf.
// Žádný z nich nemění prvky modelu (základ 31).
import type { Id } from '../../ids/index.ts';
import { putView, setDisplay } from '../../model/update.ts';
import { mergeDisplay, type ImportMode } from '../../style/package-merge.ts';
import { parseDisplayPackage } from '../../style/package.ts';
import { withItems } from '../../style/items/store.ts';
import { withPenWidth } from '../../style/pens.ts';
import type { Category } from '../../model/categories.ts';
import type { CategoryGraphics, DisplaySettings, GraphicEffect, Style } from '../../style/types.ts';
import { detailOf, layerState, phaseFilterOf } from '../../view/effective.ts';
import { hatchNodeId } from '../../view/hatch-layers.ts';
import type { GraphicView } from '../../view/types.ts';
import { copySetHidden } from '../../view/set-hidden.ts';
import { styleOf, viewOf } from '../lookup.ts';
import { putSection } from '../section/section.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { HATCH_SCALE_MAX, HATCH_SCALE_MIN } from '../../hatch/scale.ts';
import { nextOrder } from './style-manage.ts';
import { styleName } from './style-name.ts';

/** Grafika kategorií stylu s místní úpravou pohledu; co úprava nemění, zůstane ze stylu. */
function mergedCategories(style: Style, local: CategoryGraphics = {}): CategoryGraphics {
  const own = Object.entries(local) as [Category, GraphicEffect][];
  const merged = own.map(([cat, g]) => [cat, { ...style.categoryGraphics[cat], ...g }]);
  return { ...style.categoryGraphics, ...Object.fromEntries(merged) };
}

/** Nový styl z účinného stavu pohledu (půdorys, řez, pohled na fasádu) a nastavení zobrazení, kde už je. */
function styleFromView(d: DisplaySettings, view: GraphicView, style: Style, name: string, newId: () => Id) {
  const joints = view.local.detail === 'coarse' ? hatchNodeId(d, 'finish') : null;
  const states = Object.fromEntries(
    Object.keys(d.layers).map((id) => {
      const st = layerState(d, view, id);
      // Spárořez vypíná hrubá podrobnost zvolená ve výkresu, ne ta ze stylu: ve stylu ho drží skrytý vrstva.
      return [id, id === joints ? { ...st, visible: false } : st];
    }),
  );
  const combo = { id: newId(), name, states };
  // Pravidla pohledu jdou do vlastní kombinace přepisů nového stylu (před pravidla stylu).
  const baseCombo = view.local.overrideCombinationId ?? style.overrideCombinationId;
  const viewRules = view.local.ruleIds ?? [];
  const comboRules = d.overrideCombinations[baseCombo]?.ruleIds ?? [];
  const ruleIds = [...viewRules, ...comboRules.filter((r) => !viewRules.includes(r))];
  const rules = viewRules.length ? { id: newId(), name, ruleIds } : null;
  const { source: _s, ...base } = withItems(style, view.local.items ?? {});
  const next: Style = {
    ...base,
    id: newId(),
    name,
    // Nový styl je v přepínači sad poslední a vidět, i když vznikl ze stylu jen pro výkresy (jako style.create).
    order: nextOrder(d),
    hidden: false,
    layerCombinationId: combo.id,
    detail: detailOf(d, view),
    overrideCombinationId: rules?.id ?? baseCombo,
    phaseFilterId: phaseFilterOf(d, view),
    categoryGraphics: mergedCategories(style, view.local.categoryGraphics),
  };
  const display: DisplaySettings = {
    ...d,
    layerCombinations: { ...d.layerCombinations, [combo.id]: combo },
    overrideCombinations: rules ? { ...d.overrideCombinations, [rules.id]: rules } : d.overrideCombinations,
    styles: { ...d.styles, [next.id]: next },
  };
  return { display, styleId: next.id, created: [next.id, combo.id, ...(rules ? [rules.id] : [])] };
}

export const styleSaveFromView = defineCommand<{ viewId: Id; name: string }>({
  name: 'style.saveFromView',
  label: 'Uložit jako sadu',
  description:
    'Uloží aktuální stav pohledu (styl + místní úpravy včetně pravidel pohledu a filtru rekonstrukce) jako ' +
    'nový styl a pohled ho začne používat (bude „beze změn“). viewId = půdorys, řez nebo pohled na fasádu. ' +
    'Co skrývá dosavadní sada, skryje i nová. Měřítko, ručně skryté prvky a skryté čáry zůstanou u pohledu.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id, name: { type: 'string' } }, ['viewId', 'name']),
  run(model, p, ctx) {
    const d = model.display;
    const sec = model.sections[p.viewId];
    const view = sec ?? viewOf(model, p.viewId);
    const name = styleName(d, p.name);
    const made = styleFromView(d, view, styleOf(model, view.styleId), name, () => ctx.newId());
    const m = copySetHidden(setDisplay(model, made.display), view.styleId, made.styleId);
    const clean = { styleId: made.styleId, layerCombinationId: null, local: {}, phaseFilterId: null };
    return {
      model: sec ? putSection(m, { ...sec, ...clean }) : putView(m, { ...viewOf(model, p.viewId), ...clean }),
      created: made.created,
    };
  },
});

export const displayImport = defineCommand<{ json: string; mode: ImportMode }>({
  name: 'display.import',
  label: 'Import nastavení zobrazení',
  description:
    'Načte balíček zobrazení (JSON): styly, vrstvy, pravidla, kombinace, pera. Při shodě názvů nahradí, ' +
    'nebo ponechá obě. Prvky modelu se nikdy nemění; neplatný soubor nic nezmění.',
  group: 'Zobrazení',
  params: S.object({ json: { type: 'string' }, mode: S.enumOf(['replace', 'keep-both'], 'shoda názvů') }, [
    'json',
    'mode',
  ]),
  run(model, p, ctx) {
    const parsed = parseDisplayPackage(p.json);
    if (!parsed.ok) return fail('invalid', `Import se neprovedl: ${parsed.errors.join('; ')}`);
    return { model: setDisplay(model, mergeDisplay(model.display, parsed.settings, p.mode, ctx.newId)) };
  },
});

/** Nejtlustší pero (mm na papíře): víc už není čára, ale překlep (35 místo 0,35). */
const MAX_PEN_MM = 10;

export const displaySetPenWidth = defineCommand<{ pen: number; scale: number; mm: number }>({
  name: 'display.setPenWidth',
  label: 'Tloušťka pera',
  description: 'Změní tloušťku pera (mm na papíře) pro jedno měřítko; změní se všechny čáry s tímto perem.',
  group: 'Zobrazení',
  params: S.object(
    {
      pen: { type: 'integer', minimum: 1 },
      scale: S.number('měřítko', { exclusiveMinimum: 0 }),
      mm: S.number('mm', { exclusiveMinimum: 0, maximum: MAX_PEN_MM }),
    },
    ['pen', 'scale', 'mm'],
  ),
  run(model, p) {
    try {
      const penTable = withPenWidth(model.display.penTable, p.pen, p.scale, p.mm);
      return { model: setDisplay(model, { ...model.display, penTable }) };
    } catch (e) {
      return fail('invalid', (e as Error).message);
    }
  },
});

export const styleSetHatchScale = defineCommand<{ styleId: Id; hatchScale: number }>({
  name: 'style.setHatchScale',
  label: 'Měřítko šraf',
  description:
    'Nastaví měřítko šraf stylu (0,5–3, výchozí 1): násobí všechny rozteče a velikosti šraf najednou, ' +
    'tvar se nemění. Platí pro všechny pohledy se stylem.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      hatchScale: S.number('násobek', { minimum: HATCH_SCALE_MIN, maximum: HATCH_SCALE_MAX }),
    },
    ['styleId', 'hatchScale'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const d = model.display;
    return {
      model: setDisplay(model, {
        ...d,
        styles: { ...d.styles, [style.id]: { ...style, hatchScale: p.hatchScale } },
      }),
    };
  },
});
