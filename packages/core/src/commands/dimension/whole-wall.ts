// Příkaz: okótovat celou stěnu (pravidla-interakce: „Okótování celé stěny“; plán stěn Z4).
// Vytvoří řetěz líc – hrany otvorů – líc a celkovou délku jako dvě skupiny zarovnaných kót v aktivní
// skupině anotací. Kóty jsou asociativní (odkazují na líce a hrany otvorů) a odemčené.
import type { Id } from '../../ids/index.ts';
import { withLineThrough } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { ArcMeasure, Dimension, FaceRef } from '../../dimension/types.ts';
import { viewDimensionSettings } from '../../dimension/look.ts';
import { rowIsFree } from '../../dimension/row-free.ts';
import { faceRowPoint, wholeWallRows } from '../../dimension/whole-wall.ts';
import type { Model } from '../../model/types.ts';
import { drawSectionMarks } from '../../section/mark.ts';
import { putDimensions } from '../../model/update.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { annotationLayerFor, buildDimension } from './create.ts';
import { rowClearOfTags, totalStep } from './tag-clear.ts';

/** Řada kót mezi dvojicemi hran (víc kót = jedna skupina zarovnání). */
export function row(
  model: Model,
  pairs: readonly (readonly [FaceRef, FaceRef])[],
  point: Vec2,
  layer: Id,
  ctx: CommandContext,
  arc?: ArcMeasure,
): Dimension[] {
  const gid = pairs.length > 1 ? ctx.newId() : null;
  return pairs.map((refs) => {
    const params = {
      kind: 'linear' as const,
      refs: [refs[0], refs[1]] as [FaceRef, FaceRef],
      ...(arc ? { arc } : {}),
    };
    const d = buildDimension(model, params, ctx.newId(), layer);
    return { ...withLineThrough(putDimensions(model, [d]), d, point), alignGroupId: gid };
  });
}

/** U obloukové stěny se kóty měří po oblouku líce `side` (Z5). */
export function arcMeasure(model: Model, wallId: Id, side: 'ref' | 'opp'): ArcMeasure | undefined {
  const w = wallOf(model, wallId);
  return w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9 ? { wallId: w.id, face: side } : undefined;
}

/** Nejmenší rozteč řad kót na papíře (mm): ČSN 01 3130 aspoň 7; o 1 víc, ať se pod řetěz vejde výška otvorů. */
const ROW_STEP = 8;

/**
 * Celková délka `near` posunutá v měřítku pohledu aspoň ROW_STEP za řetěz (`at` = bod čáry v kroku od řetězu) –
 * ale jen když je tam volno: kolem hotových kót zůstane dosavadní vzdálenost.
 */
function spaced(
  model: Model,
  near: Dimension,
  step: number,
  at: (step: number) => Vec2,
  viewId?: Id,
): Dimension {
  const view = viewId ? model.views[viewId] : undefined;
  if (!view || step >= ROW_STEP * view.scale) return near;
  const wide = withLineThrough(putDimensions(model, [near]), near, at(ROW_STEP * view.scale));
  const paper = viewDimensionSettings(model.display, view);
  return rowIsFree(model, wide, view.scale, paper, drawSectionMarks(model, view)) ? wide : near;
}

export interface WholeWallParams {
  wallId: Id;
  side?: 'ref' | 'opp';
  distance?: number;
  walls?: boolean;
  viewId?: Id;
  annotationLayerId?: Id;
}

export const dimensionWholeWall = defineCommand<WholeWallParams>({
  name: 'dimension.wholeWall',
  label: 'Okótovat celou stěnu',
  description:
    'Okótuje stěnu podél líce (side: ref / opp, výchozí opp): řetěz líc – hrany otvorů – líc a pod ním ' +
    'celkovou délku. distance = vzdálenost první řady od líce (mm, výchozí 800, s pohledem za kroužky popisek oken). walls: true přidá do ' +
    'řetězu i šířky všech stěn – tloušťky rohových stěn a líce napojených příček a křížících stěn ' +
    '(jen přímá stěna). Kóty jdou do aktivní skupiny anotací pohledu.',
  group: 'Kóta',
  params: S.object(
    {
      wallId: S.id,
      side: S.enumOf(['ref', 'opp'], 'líc'),
      distance: S.number('mm', { exclusiveMinimum: 0 }),
      walls: { type: 'boolean', description: 'i rohové stěny a příčky (šířky všech stěn)' },
      viewId: S.id,
      annotationLayerId: S.id,
    },
    ['wallId'],
  ),
  run(model, p, ctx) {
    const layer = annotationLayerFor(model, p);
    const side = p.side ?? 'opp';
    const distance = p.distance ?? rowClearOfTags(model, p.wallId, side, 800, p.viewId);
    const step = totalStep(model, distance, p.viewId);
    const rows =
      wholeWallRows(model, p.wallId, side, distance, step, { walls: p.walls ?? false }) ??
      fail('invalid', 'Konce stěny nejsou kolmé na stěnu; okótujte je ručně');
    const arc = arcMeasure(model, p.wallId, side);
    const at = (by: number) => faceRowPoint(model, p.wallId, side, distance + by);
    const chain = row(model, rows.chain, rows.chainPoint, layer, ctx, arc);
    const total = rows.total ? row(model, [rows.total], rows.totalPoint, layer, ctx, arc) : [];
    const dims = [...chain, ...total.map((d) => spaced(model, d, step, at, p.viewId))];
    const m = putDimensions(model, dims);
    for (const d of dims) if (!Number.isFinite(measureDimension(m, d))) fail('invalid', 'Kótu nelze změřit');
    return { model: m, created: dims.map((d) => d.id) };
  },
});
