// Předloha v příkazu ceiling.create: na nový podhled položí úrovně, hrany a ukončení u stěn stejnými příkazy, jaké
// používá myš, takže výsledek jde dál upravovat jako kreslený rukou.
import { edgeRows, wallRows } from '../../ceiling/edge-rows.ts';
import { isPair } from '../../ceiling/edge-use.ts';
import {
  CEILING_PRESET_KEYS,
  CEILING_PRESETS,
  isCeilingPreset,
  presetRing,
  presetSide,
  type CeilingPreset,
  type CeilingPresetKey,
  type PresetLevel,
} from '../../ceiling/presets.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import type { CeilingHeight } from '../../ceiling/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { ceilingSetEdge, ceilingSetWallEdge } from './edge.ts';
import { ceilingAddLevel } from './level.ts';

export interface PresetInput {
  preset?: CeilingPresetKey;
  recipe?: Record<string, unknown>;
}

export const PRESET_SCHEMA = {
  preset: S.enumOf(
    CEILING_PRESET_KEYS,
    'předloha: flat = rovný (výchozí), band = pás 500 po obvodu s LED, raise = zvýšený střed s LED kaslíkem, ' +
      'drop = sníženina nad linkou, island = ostrůvek nad stolem',
  ),
  recipe: {
    type: 'object' as const,
    description: 'vlastní předloha z dotazu ceiling.asPreset (úrovně a hrany s odstupy od stěn)',
  },
};

export function presetFor(p: PresetInput): CeilingPreset {
  if (p.recipe === undefined) return CEILING_PRESETS[p.preset ?? 'flat'];
  if (p.preset) fail('invalid-params', 'Zadej preset, nebo recipe, ne obojí');
  return isCeilingPreset(p.recipe)
    ? p.recipe
    : fail('invalid-params', 'Předloha nemá platný tvar (dotaz ceiling.asPreset)');
}

/** Výška snížená o `lower` mm, zadaná stejným způsobem. */
export const loweredBy = (h: CeilingHeight, lower: number): CeilingHeight => ({
  from: h.from,
  value: h.from === 'slab' ? h.value + lower : h.value - lower,
});

function levelHeight(s: CeilingSolved, l: PresetLevel, wanted: CeilingHeight) {
  const structure = s.structure - s.floor;
  const asked = wanted.from === 'slab' ? structure - wanted.value : wanted.value;
  const lower = l.clear !== undefined && l.clear <= asked - 50 ? asked - l.clear : l.lower;
  const h = loweredBy(wanted, lower);
  return h.from === 'slab' ? { drop: h.value } : { clearHeight: h.value };
}

/** Položí na nový podhled úrovně a hrany předlohy; `wanted` = zadaná výška podhledu. */
export function withPreset(
  m: Model,
  ceilingId: Id,
  preset: CeilingPreset,
  wanted: CeilingHeight,
  ctx: CommandContext,
): Model {
  let model = m;
  const now = () => solvedCeiling(model, ceilingId) ?? fail('not-found', 'Podhled nevznikl');
  const ids: Id[] = [];
  // Pás se vkládá pod ostatní sám, pořadí ostatních drží předloha.
  for (const l of preset.levels) {
    const ring = presetRing(model, now(), l);
    const r = ceilingAddLevel.run(
      model,
      {
        ceilingId,
        kind: l.kind,
        ...(l.name && { name: l.name }),
        ...(l.band !== undefined && { width: l.band }),
        ...ring,
        ...levelHeight(now(), l, wanted),
      },
      ctx,
    );
    model = r.model;
    ids.push(...(r.created ?? []));
  }
  for (const e of preset.edges) {
    const [a, b] = [presetSide(e.a, ids), presetSide(e.b, ids)];
    // V jiné místnosti se úrovně nemusí dotýkat.
    if (edgeRows(model, now()).some((x) => isPair({ a, b }, ...x.pair)))
      model = ceilingSetEdge.run(model, { ceilingId, a, b, edge: e.edge }, ctx).model;
  }
  if (preset.walls) model = ceilingSetWallEdge.run(model, { ceilingId, edge: preset.walls }, ctx).model;
  else if (preset.windows)
    for (const w of wallRows(model, now()).filter((x) => x.windows))
      model = ceilingSetWallEdge.run(model, { ceilingId, wallId: w.wallId, edge: preset.windows }, ctx).model;
  return model;
}
