// Vlastní předlohy podhledů v projektu: uložit z hotového podhledu nebo z tvaru (recipe), smazat. Zakládá se z nich
// ceiling.create s presetId; šablona a převzetí nastavení je nesou dál.
import { sameContent } from '../../clipboard/remap.ts';
import { presetBody, projectPresets, type OwnCeilingPreset } from '../../ceiling/own-presets.ts';
import { isCeilingPreset, presetErrors } from '../../ceiling/preset-schema.ts';
import { presetOf, type CeilingPreset } from '../../ceiling/presets.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { omitIds } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';

interface SaveParams {
  ceilingId?: Id;
  recipe?: Record<string, unknown>;
  recipes?: Record<string, unknown>[];
  name?: string;
  presetId?: Id;
}

const UNNAMED = 'Vlastní podhled';

export const ownPresetOf = (m: Model, id: Id): OwnCeilingPreset =>
  m.ceilingPresets[id] ?? fail('not-found', `Předloha podhledu ${id} v projektu není`);

function fromCeiling(m: Model, ceilingId: Id, name: string | undefined): CeilingPreset {
  const s = solvedCeiling(m, ceilingId) ?? fail('not-found', `Podhled ${ceilingId} neexistuje`);
  return presetOf(m, s, name || s.room?.name || UNNAMED);
}

function fromRecipe(recipe: unknown, name: string | undefined): CeilingPreset {
  if (!isCeilingPreset(recipe))
    return fail(
      'invalid-params',
      `Předloha nemá platný tvar: ${presetErrors(recipe).slice(0, 3).join('; ')}`,
    );
  return { ...recipe, name: name || recipe.name.trim() || UNNAMED };
}

function bodiesOf(m: Model, p: SaveParams): CeilingPreset[] {
  if ([p.ceilingId, p.recipe, p.recipes].filter(Boolean).length !== 1)
    return fail('invalid-params', 'Zadej právě jedno: ceilingId, recipe, nebo recipes');
  if (p.recipes && (p.presetId || p.name)) fail('invalid-params', 'recipes: název a presetId sem nepatří');
  const name = p.name?.trim();
  if (p.ceilingId) return [fromCeiling(m, p.ceilingId, name)];
  return (p.recipes ?? [p.recipe]).map((r) => fromRecipe(r, name));
}

/** Zapíše předlohu (`id` = přepsat); shodnou nechá, obsazenému názvu dá číslo. */
function put(m: Model, body: CeilingPreset, id: Id | undefined, newId: () => Id) {
  const others = projectPresets(m).filter((x) => x.id !== id);
  const same = !id && others.find((x) => sameContent(presetBody(x), body));
  if (same) return { model: m, preset: same };
  const names = others.map((x) => x.name);
  const name = uniqueName(names, body.name, (i) => `${body.name} ${i}`);
  const preset = { ...body, name, id: id ?? newId() };
  return { model: { ...m, ceilingPresets: { ...m.ceilingPresets, [preset.id]: preset } }, preset };
}

const save = defineCommand<SaveParams>({
  name: 'ceilingPreset.save',
  label: 'Uložit jako předlohu',
  description:
    'Uloží hotový podhled ceilingId (nebo tvar recipe z dotazu ceiling.asPreset, více tvarů recipes) mezi ' +
    'vlastní předlohy projektu. Nese je soubor, šablona i Převzít nastavení. Shodná předloha se nezdvojí, ' +
    'stejný název s jiným obsahem dostane číslo. presetId = přepsat tuto předlohu. Nový podhled z předlohy: ' +
    'ceiling.create s presetId.',
  group: GROUP,
  examples: [{ ceilingId: 'CEILING_ID', name: 'Obývák s LED' }],
  params: S.object(
    {
      ceilingId: S.id,
      recipe: { type: 'object', description: 'tvar předlohy z dotazu ceiling.asPreset' },
      recipes: { type: 'array', items: { type: 'object' }, description: 'více tvarů předloh najednou' },
      name: { type: 'string', description: 'název; chybí = podle místnosti' },
      presetId: { ...S.id, description: 'přepsat uloženou předlohu' },
    },
    [],
  ),
  run(m, p, ctx) {
    if (p.presetId) ownPresetOf(m, p.presetId);
    let model = m;
    const saved: OwnCeilingPreset[] = [];
    for (const body of bodiesOf(m, p)) {
      const r = put(model, body, p.presetId, ctx.newId);
      model = r.model;
      saved.push(r.preset);
    }
    const created = saved.flatMap((x) => (m.ceilingPresets[x.id] ? [] : [x.id]));
    return { model, created, output: { presets: saved.map((x) => ({ presetId: x.id, name: x.name })) } };
  },
});

const remove = defineCommand<{ presetId: Id }>({
  name: 'ceilingPreset.delete',
  label: 'Smazat předlohu',
  description: 'Smaže vlastní předlohu podhledu z projektu. Podhledy z ní založené zůstanou.',
  group: GROUP,
  examples: [{ presetId: 'PRESET_ID' }],
  params: S.object({ presetId: S.id }, ['presetId']),
  run(m, p) {
    ownPresetOf(m, p.presetId);
    return { model: { ...m, ceilingPresets: omitIds(m.ceilingPresets, [p.presetId]) } };
  },
});

export const OWN_PRESET_COMMANDS = [save, remove] as const;
