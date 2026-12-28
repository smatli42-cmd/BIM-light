// Příkaz fixture.dimension (docs/navrh-zarizovaci-predmety.md, Z3; maketa „Kóty – osy předmětů a baterií“): okótuje osy a
// kraje zařizovacích předmětů místnosti v půdorysu. Jsou to běžné kóty podlaží (základ 28) navázané na předmět a líc
// stěny, jdou tedy s nimi. Opakované volání nahradí dřívější odemčené, ruční a zamčené zůstanou (základ 16).
import { withLineThrough } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { Dimension } from '../../dimension/types.ts';
import { FIXTURE_DIM_SPACING, fixtureDimPlan, fixtureDims } from '../../fixture/dim-plan.ts';
import type { Id } from '../../ids/index.ts';
import { putDimensions, removeDimensions } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import { annotationLayerFor, buildDimension } from '../dimension/create.ts';
import { roomOf } from '../room/room.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface Params {
  roomId: Id;
  viewId?: Id;
  annotationLayerId?: Id;
  distance?: number;
  spacing?: number;
  remove?: boolean;
}

function layerOf(m: Model, p: Params, storeyId: Id): Id {
  const v = p.viewId ? m.views[p.viewId] : undefined;
  if (v && v.storeyId !== storeyId) fail('invalid-params', 'Pohled viewId je jiného podlaží než místnost');
  if (p.viewId || p.annotationLayerId) return annotationLayerFor(m, p);
  const view = Object.values(m.views).find((x) => x.storeyId === storeyId);
  return view ? activeAnnotationLayer(m, view) : fail('invalid', 'Podlaží nemá půdorys – zadejte viewId');
}

export const fixtureDimension = defineCommand<Params>({
  name: 'fixture.dimension',
  label: 'Okótovat zařizovací předměty',
  description:
    'Okótuje v půdorysu zařizovací předměty místnosti roomId: u každé rovné stěny s předměty řetěz od rohu přes osy ' +
    '(WC, umyvadlo, baterie) a kraje (vana, sprcha, spotřebič) k rohu, od líce stěny, a za ním celkovou délku. Kóty jdou ' +
    's předmětem i se stěnou; opakované volání nahradí kóty z dřívějšího volání (ruční a zamčené zůstanou). remove = true ' +
    'je jen smaže. distance = odstup řetězu od vnější strany stěny (mm, výchozí 180), spacing = odstup celkové délky ' +
    '(výchozí 190); skupina anotací z viewId / annotationLayerId, jinak aktivní skupina půdorysu podlaží. Vrací id nových kót.',
  group: 'Nábytek',
  examples: [{ roomId: 'ROOM_ID' }, { roomId: 'ROOM_ID', remove: true }],
  params: S.object(
    {
      roomId: S.id,
      viewId: S.id,
      annotationLayerId: S.id,
      distance: S.number('odstup řetězu od vnější strany stěny (mm)', { exclusiveMinimum: 0 }),
      spacing: S.number('odstup celkové délky od řetězu (mm)', { exclusiveMinimum: 0 }),
      remove: { type: 'boolean', description: 'jen smazat kóty z dřívějšího volání' },
    },
    ['roomId'],
  ),
  run(model, p, ctx) {
    const room = roomOf(model, p.roomId);
    const old = fixtureDims(model, room.id).filter((d) => !d.locked);
    const m = removeDimensions(
      model,
      old.map((d) => d.id),
    );
    if (p.remove) return { model: m };
    const layer = layerOf(m, p, room.storeyId);
    const rows = fixtureDimPlan(m, room, {
      distance: p.distance ?? FIXTURE_DIM_SPACING.distance,
      spacing: p.spacing ?? FIXTURE_DIM_SPACING.spacing,
    });
    const made = rows.flatMap((row): Dimension[] => {
      const alignGroupId = row.pairs.length > 1 ? ctx.newId() : null;
      return row.pairs.map(([a, b]) => {
        const d = buildDimension(m, { kind: 'linear', refs: [a, b] }, ctx.newId(), layer);
        const placed = withLineThrough(putDimensions(m, [d]), d, row.point);
        return { ...placed, alignGroupId, generatorId: room.id };
      });
    });
    if (!made.length) fail('invalid', 'V místnosti není u rovné stěny žádný zařizovací předmět');
    const next = putDimensions(m, made);
    for (const d of made)
      if (!Number.isFinite(measureDimension(next, d))) fail('invalid', 'Kótu nelze změřit');
    return { model: next, created: made.map((d) => d.id) };
  },
});
