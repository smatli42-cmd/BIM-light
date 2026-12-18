// Příkaz: okótovat otvory (ČSN 01 3420; Archicad „Automatic Dimensioning – openings“). Vybraná okna a dveře
// dostanou kótu šířky otvoru (nad čarou šířka, pod ní výška a parapet – kreslí dimension/draw.ts), nebo se
// okótují všechny otvory stěny řetězem líc – otvor – pilíř – … – líc. Kóty jsou asociativní (hrany otvoru)
// a v jedné řadě zarovnané; výchozí strana = vnější líc okna (Rozhodl Code okna 19).
import type { Id } from '../../ids/index.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { Dimension, FaceRef } from '../../dimension/types.ts';
import { faceRowPoint, wholeWallRows } from '../../dimension/whole-wall.ts';
import type { Model } from '../../model/types.ts';
import { putDimensions } from '../../model/update.ts';
import { openingsOf } from '../../opening/geometry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { annotationLayerFor } from './create.ts';
import { rowClearOfTags } from './tag-clear.ts';
import { arcMeasure, row } from './whole-wall.ts';

export interface OpeningsDimParams {
  openingIds?: Id[];
  wallId?: Id;
  side?: 'ref' | 'opp';
  distance?: number;
  viewId?: Id;
  annotationLayerId?: Id;
}

/** Vnější líc stěny podle první výplně (okno / dveře se otvírají dovnitř); bez výplně 'opp'. */
export function exteriorSide(model: Model, wallId: Id): 'ref' | 'opp' {
  const fill = openingsOf(model, wallId).find((o) => o.fill)?.fill;
  return fill ? (fill.openSide === 'ref' ? 'opp' : 'ref') : 'opp';
}

const span = (wallId: Id, openingId: Id): readonly [FaceRef, FaceRef] => [
  { wallId, face: 'start', openingId },
  { wallId, face: 'end', openingId },
];

function wallRow(
  model: Model,
  wallId: Id,
  p: OpeningsDimParams,
  ids: readonly Id[] | null,
  ctx: CommandContext,
) {
  const side = p.side ?? exteriorSide(model, wallId);
  const distance = p.distance ?? rowClearOfTags(model, wallId, side, 600, p.viewId);
  const layer = annotationLayerFor(model, p);
  const arc = arcMeasure(model, wallId, side);
  if (ids) {
    const pairs = ids.map((id) => span(wallId, id));
    return row(model, pairs, faceRowPoint(model, wallId, side, distance), layer, ctx, arc);
  }
  const rows =
    wholeWallRows(model, wallId, side, distance, distance / 2) ??
    fail('invalid', 'Konce stěny nejsou kolmé na stěnu; vyberte otvory a okótujte je jednotlivě');
  return row(model, rows.chain, rows.chainPoint, layer, ctx, arc);
}

export const dimensionOpenings = defineCommand<OpeningsDimParams>({
  name: 'dimension.openings',
  label: 'Okótovat otvory',
  description:
    'Okótuje okna a dveře podle ČSN 01 3420: openingIds = kóta šířky každého otvoru (otvory jedné stěny ' +
    'v jedné řadě), wallId = řetěz líc – otvory a pilíře – líc stěny. Nad kótovací čarou šířka, pod ní ' +
    'výška otvoru a podle stylu v závorce parapet „1 980 (850)“, dveře jen šířka; u bezrámového okna nejužší místo, u oblouku ' +
    'po oblouku. side = líc (výchozí vnější líc okna), distance = vzdálenost řady od líce (mm, výchozí 600, ' +
    's pohledem za kroužky popisek oken).',
  group: 'Kóta',
  params: S.object(
    {
      openingIds: { type: 'array', items: S.id, minItems: 1 },
      wallId: S.id,
      side: S.enumOf(['ref', 'opp'], 'líc'),
      distance: S.number('mm', { exclusiveMinimum: 0 }),
      viewId: S.id,
      annotationLayerId: S.id,
    },
    [],
  ),
  run(model, p, ctx) {
    if (!p.openingIds && !p.wallId) fail('invalid', 'Zadejte otvory (openingIds) nebo stěnu (wallId)');
    if (!p.openingIds && !openingsOf(model, p.wallId as Id).length) fail('invalid', 'Stěna nemá otvory');
    const byWall = new Map<Id, Id[]>();
    for (const id of p.openingIds ?? []) {
      const o = model.openings[id] ?? fail('not-found', `Otvor ${id} neexistuje`);
      byWall.set(o.hostId, [...(byWall.get(o.hostId) ?? []), id]);
    }
    const dims: Dimension[] = p.openingIds
      ? [...byWall].flatMap(([w, ids]) => wallRow(model, w, p, ids, ctx))
      : wallRow(model, p.wallId as Id, p, null, ctx);
    const m = putDimensions(model, dims);
    for (const d of dims) if (!Number.isFinite(measureDimension(m, d))) fail('invalid', 'Kótu nelze změřit');
    return { model: m, created: dims.map((d) => d.id) };
  },
});
