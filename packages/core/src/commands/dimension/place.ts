// Příkazy: usazení kót (pravidla-interakce, kóty 2–4, 7). Nová kóta / řada se nese na myši
// a vznikne až kliknutím; zarovnané kóty tvoří skupinu a hýbou se spolu; Alt kótu ze skupiny vyjme.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putDimensions } from '../../model/update.ts';
import { withLineThrough, withMidOffset } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type {
  ArcMeasure,
  Dimension,
  DimRef,
  FaceRef,
  LengthMeasure,
  OutlineRef,
} from '../../dimension/types.ts';
import { dimensionOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { annotationLayerFor, ARC_SCHEMA, buildDimension, DIM_REF_SCHEMA } from './create.ts';

const IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;

/** Zařadí kóty do skupiny kóty `alignWith` (pravidla-interakce, kóty 4). */
function joinGroup(model: Model, ids: readonly Id[], alignWith: Id, newId: IdGenerator): Model {
  const target = dimensionOf(model, alignWith);
  const gid = target.alignGroupId ?? newId();
  const oldGroups = new Set(ids.map((id) => model.dimensions[id]?.alignGroupId).filter(Boolean));
  const members = Object.values(model.dimensions).filter(
    (d) => ids.includes(d.id) || d.id === alignWith || (d.alignGroupId && oldGroups.has(d.alignGroupId)),
  );
  return putDimensions(
    model,
    members.map((d) => ({ ...d, alignGroupId: gid })),
  );
}

/** Kóty, které se hýbou spolu (kóty 4): celé řady jmenovaných kót, s `detach` jen ony samy – stejně jako tažení myší. */
export function movedTogether(model: Model, ids: readonly Id[], detach?: boolean): Id[] {
  const named = ids.map((id) => dimensionOf(model, id));
  const groups = new Set(detach ? [] : named.flatMap((d) => d.alignGroupId ?? []));
  const rest = Object.values(model.dimensions).filter((d) => d.alignGroupId && groups.has(d.alignGroupId));
  return [...new Set([...ids, ...rest.map((d) => d.id)])];
}

export interface PlaceParams {
  dimensionIds: Id[];
  point: Vec2;
  alignWith?: Id;
  detach?: boolean;
}

export const dimensionPlace = defineCommand<PlaceParams>({
  name: 'dimension.place',
  label: 'Posunout kótu',
  description:
    'Posune kótovací čáru kót tak, aby procházela bodem. Kóta z řady (skupina zarovnání) vezme s sebou celou ' +
    'řadu, stačí jmenovat jednu. detach = posunout jen jmenované kóty a vyjmout je z řady (Alt). alignWith = ' +
    'zarovnat s jinou kótou (vznikne skupina zarovnání).',
  group: 'Kóta',
  params: S.object({ dimensionIds: IDS, point: S.point, alignWith: S.id, detach: { type: 'boolean' } }, [
    'dimensionIds',
    'point',
  ]),
  run(model, p, ctx) {
    const ids = movedTogether(model, p.dimensionIds, p.detach);
    const moved = ids.map((id) => {
      const d = withLineThrough(model, dimensionOf(model, id), p.point);
      return p.detach ? { ...d, alignGroupId: null } : d;
    });
    const m = putDimensions(model, moved);
    return { model: p.alignWith ? joinGroup(m, ids, p.alignWith, ctx.newId) : m };
  },
});

type SetItem =
  | { kind: 'linear'; refs: [DimRef, DimRef]; ownerRef?: 0 | 1; arc?: ArcMeasure }
  | { kind: 'length'; ref: FaceRef | OutlineRef; measure?: LengthMeasure };

export interface CreateSetParams {
  viewId?: Id;
  annotationLayerId?: Id;
  items: SetItem[];
  point?: Vec2;
  alignWith?: Id;
}

const ITEM_SCHEMA: JsonSchema = {
  oneOf: [
    S.object(
      {
        kind: S.enumOf(['linear'], ''),
        refs: { type: 'array', items: DIM_REF_SCHEMA, minItems: 2, maxItems: 2 },
        ownerRef: { type: 'integer', enum: [0, 1] },
        arc: ARC_SCHEMA,
      },
      ['kind', 'refs'],
    ),
    S.object(
      {
        kind: S.enumOf(['length'], ''),
        ref: DIM_REF_SCHEMA,
        measure: S.enumOf(['arc', 'chord', 'radius', 'diameter'], 'délka líce, tětiva, poloměr, průměr'),
      },
      ['kind', 'ref'],
    ),
  ],
};

export const dimensionCreateSet = defineCommand<CreateSetParams>({
  name: 'dimension.createSet',
  label: 'Řada kót',
  description:
    'Vytvoří řadu kót (řetěz jako v Revitu) najednou: všechny leží na čáře přes bod `point` a tvoří ' +
    'skupinu zarovnání; alignWith ji zarovná s dřívější řadou. Kóty jsou odemčené.',
  group: 'Kóta',
  params: S.object(
    {
      viewId: S.id,
      annotationLayerId: S.id,
      items: { type: 'array', items: ITEM_SCHEMA, minItems: 1 },
      point: S.point,
      alignWith: S.id,
    },
    ['items'],
  ),
  run(model, p, ctx) {
    const layer = annotationLayerFor(model, p);
    const gid = p.items.length > 1 ? ctx.newId() : null;
    const dims: Dimension[] = p.items.map((item) => {
      let d = buildDimension(model, item, ctx.newId(), layer);
      if (p.point) d = withLineThrough(putDimensions(model, [d]), d, p.point);
      return { ...d, alignGroupId: gid };
    });
    let m = putDimensions(model, dims);
    for (const d of dims) if (!Number.isFinite(measureDimension(m, d))) fail('invalid', 'Kótu nelze změřit');
    const ids = dims.map((d) => d.id);
    if (p.alignWith) m = joinGroup(m, ids, p.alignWith, ctx.newId);
    return { model: m, created: ids };
  },
});

export const dimensionFlipSide = defineCommand<{ dimensionIds: Id[] }>({
  name: 'dimension.flipSide',
  label: 'Přepnout stranu kóty',
  description: 'Přehodí kótovací čáru (a odkazové čáry) na druhou stranu měřeného místa.',
  group: 'Kóta',
  params: S.object({ dimensionIds: IDS }, ['dimensionIds']),
  run: (model, p) => ({
    model: putDimensions(
      model,
      p.dimensionIds.map((id) => {
        const d = dimensionOf(model, id);
        return d.kind === 'angular' ? d : { ...withMidOffset(model, d, (o) => -o), alignGroupId: null };
      }),
    ),
  }),
});
