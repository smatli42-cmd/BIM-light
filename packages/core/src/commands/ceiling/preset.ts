// Předloha v příkazu ceiling.create: na nový podhled položí úrovně, hrany a ukončení u stěn stejnými příkazy, jaké
// používá myš, takže výsledek jde dál upravovat jako kreslený rukou.
import { edgeRows, wallRows } from '../../ceiling/edge-rows.ts';
import { isPair } from '../../ceiling/edge-use.ts';
import {
  CEILING_PRESET_KEYS,
  CEILING_PRESETS,
  presetRing,
  presetSide,
  type CeilingPreset,
  type CeilingPresetKey,
  type PresetLevel,
} from '../../ceiling/presets.ts';
import { presetBody } from '../../ceiling/own-presets.ts';
import { isCeilingPreset, presetErrors } from '../../ceiling/preset-schema.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import { BASE_LEVEL, type CeilingGridStart, type CeilingHeight } from '../../ceiling/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { ceilingSetEdge, ceilingSetWallEdge } from './edge.ts';
import { edgeRef } from './edge-ref.ts';
import { ceilingAddLevel } from './level.ts';
import { startedAt } from './level-shared.ts';
import { ownPresetOf } from './own-preset.ts';
import { ceilingOf, putCeilings } from './shared.ts';

export interface PresetInput {
  preset?: CeilingPresetKey;
  recipe?: Record<string, unknown>;
  presetId?: Id;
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
  presetId: { ...S.id, description: 'vlastní předloha uložená v projektu (dotaz ceilingPreset.list)' },
};

export function presetFor(m: Model, p: PresetInput): CeilingPreset {
  if (p.presetId) {
    if (p.preset || p.recipe) fail('invalid-params', 'Zadej preset, presetId, nebo recipe, jen jedno');
    return presetBody(ownPresetOf(m, p.presetId));
  }
  if (p.recipe === undefined) return CEILING_PRESETS[p.preset ?? 'flat'];
  if (p.preset) fail('invalid-params', 'Zadej preset, nebo recipe, ne obojí');
  return isCeilingPreset(p.recipe)
    ? p.recipe
    : fail(
        'invalid-params',
        `Předloha nemá platný tvar (dotaz ceiling.asPreset): ${presetErrors(p.recipe).slice(0, 3).join('; ')}`,
      );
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

/** Ukončení u všech stěn, nebo u stěn s okny; místnost bez oken nový druh nedostane. */
function withWalls(m: Model, ceilingId: Id, p: CeilingPreset, ctx: CommandContext): Model {
  const kind = p.walls ?? p.windows;
  if (!kind) return m;
  const s = solvedCeiling(m, ceilingId);
  const at = s && !p.walls ? wallRows(m, s).filter((x) => x.windows) : null;
  if (at && !at.length) return m;
  const r = edgeRef(m, kind, p.wallShape, ctx);
  if (!at) return ceilingSetWallEdge.run(r.model, { ceilingId, edge: r.edge }, ctx).model;
  return at.reduce(
    (now, w) => ceilingSetWallEdge.run(now, { ceilingId, wallId: w.wallId, edge: r.edge }, ctx).model,
    r.model,
  );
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
  const start = (levelId: Id, at?: CeilingGridStart) => {
    if (at) model = putCeilings(model, [startedAt(ceilingOf(model, ceilingId), levelId, at)]);
  };
  start(BASE_LEVEL, preset.gridStart);
  // Pás se vkládá pod ostatní sám, pořadí ostatních drží předloha.
  for (const l of preset.levels) {
    const ring = presetRing(model, now(), l);
    const r = ceilingAddLevel.run(
      model,
      {
        ceilingId,
        kind: l.kind,
        ...(l.name && { name: l.name }),
        ...(l.typeId && model.ceilingTypes[l.typeId] && { typeId: l.typeId }),
        ...(l.band !== undefined && { width: l.band }),
        ...ring,
        ...levelHeight(now(), l, wanted),
      },
      ctx,
    );
    model = r.model;
    ids.push(...(r.created ?? []));
    start(ids.at(-1) ?? '', l.gridStart);
  }
  for (const e of preset.edges) {
    const [a, b] = [presetSide(e.a, ids), presetSide(e.b, ids)];
    // V jiné místnosti se úrovně nemusí dotýkat.
    if (!edgeRows(model, now()).some((x) => isPair({ a, b }, ...x.pair))) continue;
    const r = edgeRef(model, e.edge, e.shape, ctx);
    model = ceilingSetEdge.run(r.model, { ceilingId, a, b, edge: r.edge }, ctx).model;
  }
  return withWalls(model, ceilingId, preset, ctx);
}
