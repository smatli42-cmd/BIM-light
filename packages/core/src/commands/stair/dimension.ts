// Příkaz stair.dimension (K5, navrh-schodiste-2 část 5.1 „kóty v půdorysu“): okótuje schodiště – délky ramen
// a hloubky podest, šířky ramen a zrcadlo, celkovou délku a šířku prostoru a výškové kóty podest. Kóty jsou
// běžné kóty podlaží se skupinou anotací (základ 28) navázané na hrany schodiště (odkaz `stair`), takže jdou
// se schodištěm. Opakované volání nahradí dřívější odemčené kóty, které měří jen toto schodiště.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { withLineThrough } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import { isOutlineRef, type DimRef, type Dimension, type OutlineRef } from '../../dimension/types.ts';
import type { PlanLevelDimension } from '../../level-dim/plan.ts';
import { putDimensions, removeDimensions } from '../../model/update.ts';
import { stairDimPlan, type StairDimPlan } from '../../stair/dim-plan.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import { annotationLayerFor, buildDimension } from '../dimension/create.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, stairOf } from './shared.ts';

interface Params {
  stairId: Id;
  viewId?: Id;
  annotationLayerId?: Id;
  distance?: number;
  spacing?: number;
  levels?: boolean;
}

const ref = (stairId: Id, edge: number): OutlineRef => ({ outline: 'stair', ownerId: stairId, edge });

function layerOf(m: Model, p: Params, storeyId: Id): Id {
  const v = p.viewId ? m.views[p.viewId] : undefined;
  if (v && v.storeyId !== storeyId)
    fail(
      'invalid-params',
      'Pohled viewId je jiného podlaží – kóty schodiště patří podlaží nástupu (základ 28)',
    );
  if (p.viewId || p.annotationLayerId) return annotationLayerFor(m, p);
  const view = Object.values(m.views).find((v) => v.storeyId === storeyId);
  return view ? activeAnnotationLayer(m, view) : fail('invalid', 'Podlaží nemá půdorys – zadejte viewId');
}

const onStair = (stairId: Id) => (r: DimRef) => isOutlineRef(r) && r.ownerId === stairId;

/**
 * Odemčené kóty z dřívějšího volání pryč (ruční a zamčené zůstanou – základ 16). Jen ty, které pořád měří
 * toto schodiště: kopie výškové kóty do jiného podlaží (nový odkaz) generátor nese, ale nezmizí (kontrola K5a).
 */
function dropOld(m: Model, stairId: Id): Model {
  const own = onStair(stairId);
  const dims = Object.values(m.dimensions).filter(
    (d) =>
      !d.locked &&
      d.generatorId === stairId &&
      (d.kind === 'linear' ? d.refs.every(own) : d.kind === 'length' && own(d.ref)),
  );
  const levels = Object.values(m.planLevelDims).filter(
    (d) => !d.locked && d.generatorId === stairId && d.ref.kind === 'stair' && d.ref.stairId === stairId,
  );
  const gone = new Set(levels.map((d) => d.id));
  const planLevelDims = Object.fromEntries(Object.entries(m.planLevelDims).filter(([id]) => !gone.has(id)));
  return removeDimensions(
    { ...m, planLevelDims },
    dims.map((d) => d.id),
  );
}

function dims(m: Model, stairId: Id, layer: Id, plan: StairDimPlan, ctx: CommandContext): Dimension[] {
  return plan.rows.flatMap((row) => {
    const gid = row.pairs.length > 1 ? ctx.newId() : null;
    return row.pairs.map(([a, b]) => {
      const d = buildDimension(
        m,
        { kind: 'linear', refs: [ref(stairId, a), ref(stairId, b)] },
        ctx.newId(),
        layer,
      );
      const placed = withLineThrough(putDimensions(m, [d]), d, row.point);
      return { ...placed, alignGroupId: gid, generatorId: stairId };
    });
  });
}

export const stairDimension = defineCommand<Params>({
  name: 'stair.dimension',
  label: 'Okótovat schodiště',
  description:
    'Okótuje schodiště stairId v půdorysu podlaží nástupu (ČSN 01 3420): řada ve směru nástupního ramene ' +
    '(délky ramen a hloubky podest, pod ní celková délka), příčná řada před nástupem (šířky ramen a zrcadlo, ' +
    'pod ní celková šířka) a výškové kóty podest v rámečku (levels, výchozí ano). Kóty jsou navázané na hrany ' +
    'schodiště a jdou s ním; opakované volání nahradí jen kóty z dřívějšího volání (ruční a zamčené zůstanou). distance = ' +
    'odstup první řady (mm, výchozí 600), spacing = odstup celkové řady (výchozí 400); skupina anotací ' +
    'z viewId / annotationLayerId, jinak aktivní skupina půdorysu podlaží. Vrací id nových kót.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID' },
    { stairId: 'STAIR_ID', viewId: 'VIEW_ID', distance: 800, levels: false },
  ],
  params: S.object(
    {
      stairId: S.id,
      viewId: S.id,
      annotationLayerId: S.id,
      distance: S.number('odstup první řady od schodiště (mm)', { exclusiveMinimum: 0 }),
      spacing: S.number('odstup celkové řady od řetězu (mm)', { exclusiveMinimum: 0 }),
      levels: { type: 'boolean', description: 'výškové kóty podest (výchozí ano)' },
    },
    ['stairId'],
  ),
  run(model, p, ctx) {
    const s = stairOf(model, p.stairId);
    const layer = layerOf(model, p, s.storeyId);
    let m = dropOld(model, s.id);
    const plan = stairDimPlan(m, s, { distance: p.distance ?? 600, spacing: p.spacing ?? 400 });
    const made = dims(m, s.id, layer, plan, ctx);
    if (!made.length) fail('invalid', 'Schodiště nemá hrany ke kótování (stopa po oblouku nebo šikmá)');
    m = putDimensions(m, made);
    for (const d of made) if (!Number.isFinite(measureDimension(m, d))) fail('invalid', 'Kótu nelze změřit');
    const levels: PlanLevelDimension[] =
      p.levels === false
        ? []
        : plan.levels.map((l) => ({
            id: ctx.newId(),
            storeyId: s.storeyId,
            ref: { kind: 'stair', stairId: s.id, zone: l.zone },
            point: l.point,
            textAt: l.point,
            marker: 'box',
            absolute: false,
            annotationLayerId: layer,
            locked: false,
            generatorId: s.id,
          }));
    m = { ...m, planLevelDims: { ...m.planLevelDims, ...Object.fromEntries(levels.map((d) => [d.id, d])) } };
    return { model: m, created: [...made.map((d) => d.id), ...levels.map((d) => d.id)] };
  },
});
