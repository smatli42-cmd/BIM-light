// Dotaz pro AI (návrh šablon a pohledů 2.1 a 6, SP1): styl jako úplná sada – co všechno určuje vzhled
// (předloha podrobnosti, kombinace vrstev a přepisů, filtr rekonstrukce, měřítko, šrafy, skupina anotací,
// položky kresby, významy čar, kóty, písmo, pořadí v přepínači) a kolik pohledů styl používá.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { orderedStyles, styleUserCount, styleUsers } from '../style/sets.ts';
import type { Style } from '../style/types.ts';
import { hiddenBySet } from '../view/set-hidden.ts';
import { defineQuery } from './types.ts';

function layerSummary(m: Model, s: Style) {
  const d = m.display;
  const combo = d.layerCombinations[s.layerCombinationId];
  const names = (visible: boolean) =>
    Object.values(d.layers)
      .filter((l) => (combo?.states[l.id]?.visible ?? true) === visible)
      .map((l) => l.name);
  const sharedWith = Object.values(d.styles)
    .filter((o) => o.id !== s.id && o.layerCombinationId === s.layerCombinationId)
    .map((o) => o.name);
  return {
    id: s.layerCombinationId,
    name: combo?.name ?? null,
    visible: names(true),
    hidden: names(false),
    sharedWith,
  };
}

/** Úplná sada jednoho stylu. */
export function styleSummary(m: Model, s: Style) {
  const d = m.display;
  const oc = d.overrideCombinations[s.overrideCombinationId];
  const phase = s.phaseFilterId ? d.overrideCombinations[s.phaseFilterId] : null;
  const users = styleUsers(m, s.id);
  return {
    id: s.id,
    name: s.name,
    presetOf: s.presetOf ?? null,
    order: s.order ?? null,
    hidden: s.hidden === true,
    detail: s.detail,
    layerCombination: layerSummary(m, s),
    overrideCombination: {
      id: s.overrideCombinationId,
      name: oc?.name ?? null,
      rules: (oc?.ruleIds ?? []).map((id) => d.rules[id]?.name ?? id),
    },
    phaseFilter: phase ? { id: phase.id, name: phase.name } : null,
    defaultScale: s.defaultScale,
    hatchScale: s.hatchScale,
    defaultAnnotationLayer: {
      id: s.defaultAnnotationLayerId,
      name: d.layers[s.defaultAnnotationLayerId]?.name ?? null,
    },
    items: Object.keys(s.items ?? {}).length,
    lineMeanings: Object.keys(s.lineMeanings ?? {}).length,
    categoryGraphics: Object.keys(s.categoryGraphics),
    hiddenElements: hiddenBySet(m, s.id).length,
    usedBy: { count: styleUserCount(users), ...users },
  };
}

export const styleSummaryQuery = defineQuery<{ styleId?: string }, unknown>({
  name: 'style.summary',
  label: 'Sada zobrazení',
  description:
    'Úplná sada stylu: předloha (presetOf), pořadí a skrytí v přepínači sad, předloha podrobnosti, kombinace ' +
    'vrstev (viditelné / skryté vrstvy, se kterými styly je sdílená), kombinace přepisů s pravidly, výchozí ' +
    'filtr rekonstrukce, měřítko, šrafy, skupina anotací pro nové kóty, počet upravených položek kresby ' +
    'a významů čar, počet prvků skrytých sadou (hiddenElements, style.hideElements) a pohledy, které styl používají (usedBy). Bez styleId všechny styly v pořadí ' +
    'přepínače. Úpravy: style.setOptions, style.rename, style.duplicate, style.delete, layerCombination.setStates.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id }, []),
  run(m, p) {
    if (p.styleId) {
      const s = m.display.styles[p.styleId] ?? fail('not-found', `Sada ${p.styleId} neexistuje`);
      return styleSummary(m, s);
    }
    return { styles: orderedStyles(m.display).map((s) => styleSummary(m, s)) };
  },
});
