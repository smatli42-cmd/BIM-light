// Vlastnosti stylu jako sady (návrh šablon a pohledů 2.1 a 2.3, SP1): předloha podrobnosti, kombinace vrstev
// a přepisů, výchozí filtr rekonstrukce, měřítko, šrafy, skupina anotací pro nové kóty, pořadí a skrytí
// v přepínači sad. A úprava kombinace vrstev samotné (✎ u kombinace v hlavičce stylu) – změní všechny
// styly, které ji používají. Nemění prvky modelu (základ 31).
import { HATCH_SCALE_MAX, HATCH_SCALE_MIN } from '../../hatch/scale.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { setDisplay } from '../../model/update.ts';
import { CATEGORIES, type Category } from '../../model/categories.ts';
import { renumberStyles, switcherStyles } from '../../style/sets.ts';
import { LAYER_PATCH_DESCRIPTION, patchLayerState, type LayerStatePatch } from '../../style/layer-mode.ts';
import type { Detail, Style } from '../../style/types.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkPhaseFilter } from './phase.ts';
import { checkedLayerPatch } from './layer-states.ts';

interface StyleOptions {
  styleId: Id;
  detail?: Detail;
  categoryDetail?: Partial<Record<Category, Detail>> | null;
  layerCombinationId?: Id;
  overrideCombinationId?: Id;
  phaseFilterId?: Id | null;
  defaultScale?: number;
  hatchScale?: number;
  defaultAnnotationLayerId?: Id;
  order?: number;
  hidden?: boolean;
}

function checkOptions(model: Model, style: Style, p: StyleOptions): void {
  const d = model.display;
  if (p.layerCombinationId !== undefined && !d.layerCombinations[p.layerCombinationId])
    fail('not-found', `Kombinace vrstev ${p.layerCombinationId} neexistuje`);
  const oc = p.overrideCombinationId;
  if (oc !== undefined && !d.overrideCombinations[oc])
    fail('not-found', `Kombinace přepisů ${oc} neexistuje`);
  if (oc !== undefined && d.overrideCombinations[oc]?.phase)
    fail('invalid', 'Předvolba fáze patří do phaseFilterId, ne do kombinace přepisů');
  for (const [cat, v] of Object.entries(p.categoryDetail ?? {}))
    if (!(CATEGORIES as readonly string[]).includes(cat) || !['coarse', 'medium', 'fine'].includes(v))
      fail('invalid-params', `Podrobnost kategorie ${cat}: ${String(v)} neplatná`);
  if (p.phaseFilterId === 'all') fail('invalid', 'Výchozí „vše“ stylu je null');
  checkPhaseFilter(model, p.phaseFilterId);
  const ann = p.defaultAnnotationLayerId;
  if (ann !== undefined && d.layers[ann]?.kind !== 'annotation')
    fail('invalid', `Skupina anotací ${ann} neexistuje`);
  if (p.hidden === true && !style.hidden) {
    const shown = switcherStyles(d).filter((s) => !s.hidden && s.id !== style.id);
    if (!shown.length) fail('invalid', 'Aspoň jeden styl musí zůstat v přepínači sad');
  }
}

export const styleSetOptions = defineCommand<StyleOptions>({
  name: 'style.setOptions',
  label: 'Vlastnosti stylu',
  description:
    'Nastaví vlastnosti stylu jako sady (chybějící zůstane): předloha podrobnosti (detail), kombinace vrstev ' +
    'a přepisů, podrobnost kategorií (categoryDetail, např. stěny hrubě) (id z style.summary / project.info), výchozí filtr rekonstrukce (phaseFilterId: předvolba fáze ' +
    'z view.info › phaseFilters, null = vše; pohled ho smí přepsat), výchozí měřítko, měřítko šraf, skupina ' +
    'anotací pro nové kóty, pořadí v přepínači sad (order od 0) a skrytí z přepínače (hidden: styl jen pro ' +
    'výkresy). Platí pro všechny pohledy se stylem.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      detail: S.enumOf(['coarse', 'medium', 'fine'], 'předloha podrobnosti'),
      categoryDetail: {
        oneOf: [{ type: 'object' }, { type: 'null' }],
        description:
          'podrobnost podle kategorie mimo předlohu, např. {"wall": "coarse"} = stěny jen obrysem bez hranic ' +
          'vrstev (sady Nábytek, Elektro); null = vše podle předlohy',
      },
      layerCombinationId: S.id,
      overrideCombinationId: S.id,
      phaseFilterId: { oneOf: [S.id, { type: 'null' }] },
      defaultScale: S.number('výchozí měřítko (jmenovatel)', { exclusiveMinimum: 0 }),
      hatchScale: S.number('měřítko šraf', { minimum: HATCH_SCALE_MIN, maximum: HATCH_SCALE_MAX }),
      defaultAnnotationLayerId: S.id,
      order: { type: 'integer', minimum: 0, description: 'pořadí v přepínači sad (0 = první)' },
      hidden: { type: 'boolean', description: 'skrýt z přepínače sad' },
    },
    ['styleId'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    checkOptions(model, style, p);
    const { styleId: _id, order, categoryDetail, ...patch } = p;
    const d = model.display;
    const { categoryDetail: _old, ...rest } = style;
    const cd = categoryDetail === undefined ? style.categoryDetail : categoryDetail;
    const merged: Style = {
      ...rest,
      ...patch,
      ...(cd && Object.keys(cd).length ? { categoryDetail: cd } : {}),
    };
    const next = { ...d, styles: { ...d.styles, [style.id]: merged } };
    return { model: setDisplay(model, { ...next, styles: renumberStyles(next, style.id, order) }) };
  },
});

export const layerCombinationSetStates = defineCommand<{
  combinationId: Id;
  states: Record<Id, LayerStatePatch>;
}>({
  name: 'layerCombination.setStates',
  label: 'Upravit kombinaci vrstev',
  description:
    'Změní v pojmenované kombinaci vrstev viditelnost, zámek nebo stav (mode: normal / halftone = šedá / hidden) vrstev (i skupin anotací). Platí pro všechny ' +
    'styly s touto kombinací (style.summary › layerCombination) a jejich pohledy; místní úpravy pohledů ' +
    'zůstanou. Pro jeden pohled: view.setLayerStates.',
  group: 'Zobrazení',
  params: S.object(
    { combinationId: S.id, states: { type: 'object', description: LAYER_PATCH_DESCRIPTION } },
    ['combinationId', 'states'],
  ),
  run(model, p) {
    const d = model.display;
    const combo = d.layerCombinations[p.combinationId] ?? fail('not-found', 'Kombinace vrstev neexistuje');
    const states = { ...combo.states };
    for (const [id, st] of Object.entries(p.states)) {
      if (!d.layers[id]) fail('not-found', `Vrstva ${id} neexistuje`);
      if (!st) fail('invalid-params', 'Kombinace vrstev místní úpravy nemá – místo null zadej stav vrstvy');
      const cur = states[id] ?? { visible: true, locked: false };
      states[id] = patchLayerState(cur, checkedLayerPatch(st));
    }
    return {
      model: setDisplay(model, {
        ...d,
        layerCombinations: { ...d.layerCombinations, [combo.id]: { ...combo, states } },
      }),
    };
  },
});

export const STYLE_OPTION_COMMANDS = [styleSetOptions, layerCombinationSetStates] as const;
