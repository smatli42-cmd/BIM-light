// Kombinace grafických přepisů (základ 30): pojmenovaný seřazený seznam pravidel, který použije styl nebo pohled
// (nález z praxe 2027-01-01: šla jen zkopírovat se stylem). Předvolby fází (filtr rekonstrukce) se tu nemění.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds, setDisplay } from '../../model/update.ts';
import type { DisplaySettings, OverrideCombination } from '../../style/types.ts';
import { allLocals, mapLocals } from '../../view/by-style.ts';
import type { GraphicView } from '../../view/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const RULE_IDS: JsonSchema = {
  type: 'array',
  items: S.id,
  description: 'id pravidel (rule.create, overrideCombination.list) v pořadí, první má přednost',
};

/** Kombinace, kterou jde měnit: existuje a není to předvolba fáze. */
function comboOf(d: DisplaySettings, id: Id): OverrideCombination {
  const c = d.overrideCombinations[id] ?? fail('not-found', `Kombinace přepisů ${id} neexistuje`);
  return c.phase ? fail('invalid', `„${c.name}“ je filtr rekonstrukce, ne kombinace přepisů`) : c;
}

/** Název: neprázdný a jedinečný (balíček zobrazení páruje kombinace podle názvu). */
function comboName(d: DisplaySettings, raw: string, exceptId?: Id): string {
  const name = raw.trim();
  if (!name) fail('invalid', 'Kombinace přepisů musí mít název');
  if (Object.values(d.overrideCombinations).some((c) => c.id !== exceptId && c.name === name))
    fail('invalid', `Kombinace přepisů „${name}“ už v projektu je – zvolte jiný název`);
  return name;
}

function checkRules(d: DisplaySettings, ids: readonly Id[]): Id[] {
  for (const id of ids) if (!d.rules[id]) fail('not-found', `Pravidlo ${id} neexistuje`);
  return [...new Set(ids)];
}

const putCombo = (m: Model, c: OverrideCombination): Model =>
  setDisplay(m, {
    ...m.display,
    overrideCombinations: { ...m.display.overrideCombinations, [c.id]: c },
  });

export const overrideCombinationCreate = defineCommand<{
  name: string;
  ruleIds?: Id[];
  fromCombinationId?: Id;
}>({
  name: 'overrideCombination.create',
  label: 'Nová kombinace přepisů',
  description:
    'Založí kombinaci grafických přepisů z pravidel ruleIds, nebo jako kopii fromCombinationId (pravidla z ruleIds ' +
    'jdou před ni). Sama nic nemění: pohled ji použije příkazem view.setOverrideCombination, styl style.setOptions.',
  group: 'Zobrazení',
  params: S.object(
    {
      name: { type: 'string' },
      ruleIds: RULE_IDS,
      fromCombinationId: { ...S.id, description: 'kombinace, jejíž pravidla se převezmou' },
    },
    ['name'],
  ),
  examples: [{ name: 'Studie bez výplně desek', ruleIds: ['RULE_ID'] }],
  run(model, p, ctx) {
    const d = model.display;
    const from = p.fromCombinationId ? comboOf(d, p.fromCombinationId).ruleIds : [];
    const ruleIds = checkRules(d, [...(p.ruleIds ?? []), ...from]);
    const combo = { id: ctx.newId(), name: comboName(d, p.name), ruleIds };
    return { model: putCombo(model, combo), created: [combo.id] };
  },
});

export const overrideCombinationUpdate = defineCommand<{
  combinationId: Id;
  name?: string;
  ruleIds?: Id[];
}>({
  name: 'overrideCombination.update',
  label: 'Upravit kombinaci přepisů',
  description:
    'Přejmenuje kombinaci přepisů nebo nahradí její seznam pravidel (celý, v novém pořadí). Změna platí ve všech ' +
    'stylech a pohledech, které ji používají (overrideCombination.list › usedBy).',
  group: 'Zobrazení',
  params: S.object({ combinationId: S.id, name: { type: 'string' }, ruleIds: RULE_IDS }, ['combinationId']),
  run(model, p) {
    const d = model.display;
    const c = comboOf(d, p.combinationId);
    const name = p.name === undefined ? c.name : comboName(d, p.name, c.id);
    return {
      model: putCombo(model, { ...c, name, ruleIds: p.ruleIds ? checkRules(d, p.ruleIds) : c.ruleIds }),
    };
  },
});

/** Pohledy bez místní volby kombinace `id` (i v úpravách odložených u jiného stylu). */
function dropCombo<T extends GraphicView>(rec: Readonly<Record<Id, T>>, id: Id): Readonly<Record<Id, T>> {
  const uses = (v: T) => allLocals(v).some((l) => l.overrideCombinationId === id);
  if (!Object.values(rec).some(uses)) return rec;
  const drop = (v: T): T =>
    mapLocals(v, (l) => {
      const { overrideCombinationId, ...rest } = l;
      return overrideCombinationId === id ? rest : l;
    });
  return Object.fromEntries(Object.entries(rec).map(([key, v]) => [key, uses(v) ? drop(v) : v]));
}

export const overrideCombinationDelete = defineCommand<{ combinationId: Id }>({
  name: 'overrideCombination.delete',
  label: 'Smazat kombinaci přepisů',
  description:
    'Smaže kombinaci přepisů; pohledy s ní se vrátí ke kombinaci svého stylu, pravidla v projektu zůstanou. ' +
    'Kombinaci, kterou používá styl, smazat nejde (nejdřív style.setOptions).',
  group: 'Zobrazení',
  params: S.object({ combinationId: S.id }, ['combinationId']),
  run(model, { combinationId }) {
    const d = model.display;
    const c = comboOf(d, combinationId);
    const owner = Object.values(d.styles).find((s) => s.overrideCombinationId === c.id);
    if (owner) fail('invalid', `Kombinaci přepisů „${c.name}“ používá styl ${owner.name} – smazat nejde`);
    const m = setDisplay(model, { ...d, overrideCombinations: omitIds(d.overrideCombinations, [c.id]) });
    return {
      model: {
        ...m,
        views: dropCombo(m.views, c.id),
        sections: dropCombo(m.sections, c.id),
        views3d: dropCombo(m.views3d, c.id),
        roomElevations: dropCombo(m.roomElevations, c.id),
      },
    };
  },
});

export const OVERRIDE_COMBINATION_COMMANDS = [
  overrideCombinationCreate,
  overrideCombinationUpdate,
  overrideCombinationDelete,
] as const;
