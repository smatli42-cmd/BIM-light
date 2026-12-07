// Příkaz stair.createPreset (S1, K4a): schodiště z tvaru – rovné, s mezipodestou, do L, U (čára se šířkou)
// a točité (jedna zóna po oblouku). Výška z podlaží, stupně se dopočítají; zápis přes createStair.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { resolveHeight } from '../../model/height.ts';
import type { Model, VariantRef } from '../../model/types.ts';
import { stairSteps, type StairSteps } from '../../stair/calc.ts';
import { defaultStairType } from '../../stair/library.ts';
import {
  ARC_SHAPES,
  presetPoints,
  STAIR_SHAPES,
  STAIR_SHAPE_NAMES,
  type StairShape,
} from '../../stair/presets.ts';
import { arcPresetZone } from '../../stair/presets-arc.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { createStair, FOOTPRINT_FROM } from './create.ts';
import { GROUP, heightFrom, STAIR_FIELDS, type StairFields } from './shared.ts';

interface PresetParams extends Omit<StairFields, 'lineAt' | 'corners'> {
  railingTypeId?: Id;
  footprintFrom?: 'line' | 'zones';
  storeyId: Id;
  shape: StairShape;
  origin: Vec2;
  direction?: number;
  turn?: 'left' | 'right';
  gap?: number;
  radius?: number;
  sweep?: number | null;
}

export const stairCreatePreset = defineCommand<PresetParams>({
  name: 'stair.createPreset',
  label: 'Schodiště z předvolby',
  description:
    'Vytvoří schodiště podle tvaru shape (' +
    STAIR_SHAPES.map((s) => `${s} = ${STAIR_SHAPE_NAMES[s]}`).join(', ') +
    '): origin = střed první podstupnice (nástup), direction = směr výstupu prvního ramene ve stupních ' +
    '(0 = +x, 90 = +y), turn = otočení L a U doleva / doprava, gap = zrcadlo mezi rameny U (mm, menší než ' +
    'šířka stupně), width = šířka ramene. Výška z podlaží storeyId do podlaží nad; ramena se dopočítají tak, ' +
    'aby stupně vyšly přesně (dvouramenné: první rameno o stupeň delší při lichém počtu). Točité (curved): ' +
    'turn = kam se točí (střed oblouku na té straně), radius = vnitřní poloměr (zrcadlo), sweep = středový úhel ' +
    '(°, prázdné = z počtu stupňů a b typu, nejvýš 360); stopa se uloží jako zóna po oblouku. Vrací id schodiště.',
  group: GROUP,
  params: S.object(
    {
      storeyId: S.id,
      shape: S.enumOf(STAIR_SHAPES, 'tvar schodiště'),
      origin: S.point,
      direction: S.number('směr výstupu prvního ramene (°), výchozí 0'),
      turn: S.enumOf(['left', 'right'], 'otočení L a U (výchozí left)'),
      gap: S.number('zrcadlo U (mm), výchozí 0', { minimum: 0 }),
      radius: S.number('točité: vnitřní poloměr (mm), výchozí 500', { minimum: 20 }),
      sweep: {
        oneOf: [
          S.number('točité: středový úhel (°)', { exclusiveMinimum: 0, maximum: 360 }),
          { type: 'null' },
        ],
        description: 'točité: středový úhel (°); null / chybí = z počtu stupňů a b typu',
      },
      ...Object.fromEntries(Object.entries(STAIR_FIELDS).filter(([k]) => k !== 'lineAt' && k !== 'corners')),
      railingTypeId: { ...S.id, description: 'typ zábradlí po nakreslení (railingType.list)' },
      footprintFrom: FOOTPRINT_FROM,
    },
    ['storeyId', 'shape', 'origin'],
  ),
  run(model, p, ctx) {
    const t = p.typeId ? { model, typeId: p.typeId } : defaultStairType(model, ctx.newId);
    const type = t.model.stairTypes[t.typeId] ?? fail('not-found', `Typ schodiště ${t.typeId} neexistuje`);
    if (!t.model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const h = resolveHeight(t.model, heightFrom(p.storeyId, p));
    const rules = t.model.stairRules[type.rulesId];
    const steps = stairSteps(h.top - h.bottom, type.riserMax, type.treadMin, rules?.stepTarget);
    const width = p.width ?? 1000;
    const landingDepth = p.landingDepth ?? width;
    if (ARC_SHAPES.includes(p.shape)) return arcPreset(t.model, t.typeId, p, steps, width, ctx);
    const r = presetPoints(
      {
        shape: p.shape,
        origin: p.origin,
        direction: p.direction ?? 0,
        turn: p.turn ?? 'left',
        width,
        gap: p.gap ?? 0,
        landingDepth,
      },
      steps,
    );
    if (typeof r === 'string') fail('invalid', r);
    const { shape: _s, origin: _o, direction: _d, turn: _t, gap: _g, ...rest } = p;
    return createStair(
      t.model,
      {
        ...rest,
        typeId: t.typeId,
        width,
        landingDepth,
        points: r.points,
        corners: r.corners,
        lineAt: 'center',
      },
      ctx.newId,
      ctx.variant,
    );
  },
});

/** Předvolba po oblouku: stopa = jedna zóna po oblouku (K4a), uloží se po zónách. */
function arcPreset(
  model: Model,
  typeId: Id,
  p: PresetParams,
  steps: StairSteps,
  width: number,
  ctx: { newId: IdGenerator; variant: VariantRef },
) {
  const zone = arcPresetZone(
    {
      origin: p.origin,
      direction: p.direction ?? 0,
      turn: p.turn ?? 'left',
      width,
      radius: p.radius ?? 500,
      sweep: p.sweep ?? null,
    },
    steps,
  );
  if (typeof zone === 'string') fail('invalid', zone);
  const { shape: _s, origin: _o, direction: _d, turn: _t, gap: _g, radius: _r, sweep: _w, ...rest } = p;
  return createStair(
    model,
    { ...rest, typeId, width, footprint: [zone], footprintFrom: 'zones' },
    ctx.newId,
    ctx.variant,
  );
}
