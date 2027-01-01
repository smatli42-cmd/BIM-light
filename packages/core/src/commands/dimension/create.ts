// Příkaz: nová trvalá kóta (katalog kreslení 4; pravidla-interakce: kóty 1, 11, 13).
// Nová kóta je odemčená, jde do aktivní skupiny anotací a duplicita se nikdy neodmítá.
import { cross, tangentAt } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putDimensions } from '../../model/update.ts';
import { facePath, isArcPath, measureDimension } from '../../dimension/measure.ts';
import { measuredFace } from '../../dimension/arc-dim.ts';
import {
  isOutlineRef,
  type ArcMeasure,
  type Dimension,
  type DimRef,
  type FaceRef,
  type LengthMeasure,
  type OutlineRef,
} from '../../dimension/types.ts';
import { orientPair, outlineRefValid, outlineStorey } from '../../dimension/outline-ref.ts';
import { rulesFor } from '../../rules/cross-rules.ts';
import { layerBoundary } from '../../wall/layer-boundary.ts';
import { isCap } from '../../wall/edges.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import { viewOf, wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Líc, osa nebo čelo stěny, případně hrana otvoru (příkazy, které se stěnou hýbou). */
export const WALL_FACE_SCHEMA: JsonSchema = S.object(
  {
    wallId: S.id,
    face: S.enumOf(['ref', 'opp', 'axis', 'start', 'end'], 'líc stěny nebo čelo konce'),
    openingId: { type: 'string', description: 'GlobalId otvoru: hrana otvoru (face start / end)' },
  },
  ['wallId', 'face'],
);

export const FACE_REF_SCHEMA: JsonSchema = S.object(
  {
    wallId: S.id,
    face: S.enumOf(
      ['ref', 'opp', 'axis', 'start', 'end', 'layer'],
      'líc stěny, osa stěny, čelo konce, nebo layer = hranice vrstev uvnitř stěny (líc jádra) s pořadím boundary',
    ),
    openingId: {
      type: 'string',
      description: 'GlobalId okna, dveří nebo otvoru: face start / end = hrana, axis = osa otvoru',
    },
    boundary: {
      type: 'integer',
      minimum: 1,
      description:
        'jen face layer: pořadí hranice od referenčního líce (1 = za první vrstvou); dává dimension.targets',
    },
  },
  ['wallId', 'face'],
);

/** Hrana nebo roh obrysu desky / otvoru v desce (desky D4). */
export const OUTLINE_REF_SCHEMA: JsonSchema = S.object(
  {
    outline: S.enumOf(
      [
        'slab',
        'slabOpening',
        'roofWindow',
        'beam',
        'draft',
        'stair',
        'cabinet',
        'footing',
        'ceiling',
        'item',
      ],
      'obrys desky, otvoru v desce, rám střešního okna roofWindow (ownerId = id z roofWindow.list; hrana 0 u okapu, ' +
        '1 a 3 boky, 2 u hřebene, 4 osa po spádu, 5 osa napříč; bod 0–3 rohy), trám (hrana 0–3 boky a čela, 4 = osa; bod 0–3 rohy, 4–5 konce osy), ' +
        '2D kresba (hrana = úsek tvaru, bod = úchyt podle draft.list vertices), nebo schodiště (jen hrana: ' +
        'zóna × 32 + 0 nástupní, 1 výstupní, 2… levý, 16… pravý okraj ramene, u podesty hrana obrysu; ' +
        'seznam dává stair.drawing), nebo dílec skříně cabinet (ownerId = skříň, boardId = dílec z ' +
        'cabinet.list; hrana 0–3 obrys dílce: čelo, pravý bok, záda, levý bok, 4 = osa po šířce, 5 = osa po ' +
        'hloubce – střednice boku či příčky; bod 0–3 rohy), nebo základ footing v půdorysu základů (jen hrana: 0 levý bok, ' +
        '1 pravý bok, 2 a 3 čela, 4 osa, 5 a 6 levý a pravý bok ztraceného bednění), nebo podhled ceiling v pohledu na strop ' +
        '(jen hrana 0 vlevo, 1 vpravo, 2 dole, 3 nahoře; boardId = room celý podhled, base desky bez kaslíků u stěn, id úrovně), nebo předmět item (jen hrana 0 a 1 boky, 2 záda, ' +
        '3 čelo, 4 osa kusu, 5 osa baterie na boční stěně sprchy)',
    ),
    ownerId: S.id,
    boardId: { type: 'string', description: 'dílec skříně (outline cabinet), nebo část podhledu (ceiling)' },
    edge: { type: 'integer', minimum: 0, description: 'hrana i = úsečka bod i → bod i + 1 obrysu' },
    vertex: { type: 'integer', minimum: 0, description: 'roh i obrysu (místo hrany)' },
    dir: S.number('roh: směr kótované přímky (rad); chybí = doplní se podle druhého odkazu'),
  },
  ['outline', 'ownerId'],
);
export const DIM_REF_SCHEMA: JsonSchema = { oneOf: [FACE_REF_SCHEMA, OUTLINE_REF_SCHEMA] };

/** Kóta po oblouku: měřený líc obloukové stěny (plán stěn Z5). */
export const ARC_SCHEMA: JsonSchema = {
  ...S.object({ wallId: S.id, face: S.enumOf(['ref', 'opp'], 'měřený líc') }, ['wallId', 'face']),
  description: 'kóta po oblouku: délka oblouku na líci obloukové stěny',
};

export type DimensionCreateParams = { annotationLayerId?: Id; viewId?: Id } & (
  | { kind: 'linear'; refs: [DimRef, DimRef]; ownerRef?: 0 | 1; offset?: number; arc?: ArcMeasure }
  | { kind: 'length'; ref: FaceRef | OutlineRef; offset?: number; measure?: LengthMeasure }
  | { kind: 'angular'; wallIds: [Id, Id]; ownerRef?: 0 | 1; radius?: number }
);

const common = { annotationLayerId: S.id, viewId: S.id, offset: S.number('poloha kótovací čáry (mm)') };
const owner = { type: 'integer', enum: [0, 1] } as JsonSchema;

function checkFace(model: Model, ref: DimRef, capAllowed = true) {
  if (isOutlineRef(ref)) {
    if ((ref.edge === undefined) === (ref.vertex === undefined))
      fail('invalid', 'Zadej hranu (edge), nebo roh (vertex)');
    if (!outlineRefValid(model, ref)) fail('invalid', 'Hrana nebo roh desky neexistuje');
    return;
  }
  wallOf(model, ref.wallId);
  if (ref.openingId) {
    const o = model.openings[ref.openingId];
    if (!o || o.hostId !== ref.wallId) fail('invalid', 'Otvor v této stěně neexistuje');
    if (!capAllowed || ref.face === 'layer' || !rulesFor('opening').dimensionFaces.includes(ref.face))
      fail('invalid', `Na hranu otvoru ${ref.face} nejde kótovat`);
    return;
  }
  if (ref.face === 'layer') {
    if (!capAllowed) fail('invalid', 'Délku jde kótovat jen na líci stěny');
    if (!layerBoundary(model, wallOf(model, ref.wallId), ref.boundary ?? 0))
      fail(
        'invalid',
        `Hranice vrstev ${ref.boundary ?? '(chybí boundary)'} ve stěně není – viz dimension.targets`,
      );
    return;
  }
  if (ref.boundary !== undefined) fail('invalid', 'boundary patří jen k face layer');
  if (!rulesFor('wall').dimensionFaces.includes(ref.face) || (!capAllowed && isCap(ref.face)))
    fail('invalid', `Na líc ${ref.face} nejde kótovat`);
}

/** Podlaží kóty = podlaží prvního odkazu (stěna, nebo deska / otvor v desce). */
const refStorey = (model: Model, r: DimRef): Id =>
  isOutlineRef(r)
    ? (outlineStorey(model, r) ?? fail('not-found', 'Deska, trám ani 2D kresba v půdorysu neexistuje'))
    : wallOf(model, r.wallId).storeyId;

export function annotationLayerFor(model: Model, p: { annotationLayerId?: Id; viewId?: Id }): Id {
  if (p.annotationLayerId) {
    const layer = model.display.layers[p.annotationLayerId];
    if (!layer || layer.kind !== 'annotation') fail('invalid', 'Skupina anotací neexistuje');
    return layer.id;
  }
  if (p.viewId) return activeAnnotationLayer(model, viewOf(model, p.viewId));
  return fail('invalid-params', 'Chybí skupina anotací (annotationLayerId nebo viewId)');
}

export function buildDimension(model: Model, p: DimensionCreateParams, id: Id, layerId: Id): Dimension {
  const base = {
    id,
    annotationLayerId: layerId,
    locked: false,
    value: 0,
    textOverride: null,
    alignGroupId: null,
  };
  if (p.kind === 'linear') {
    p.refs.forEach((r) => checkFace(model, r));
    const refs = orientPair(model, p.refs[0], p.refs[1], (r) => facePath(model, r));
    const [a, b] = refs.map((r) => facePath(model, r));
    if (p.arc && !measuredFace(model, p.arc)) fail('invalid', 'Kóta po oblouku potřebuje obloukovou stěnu');
    if (!p.arc && a && b && Math.abs(cross(tangentAt(a, 'start'), tangentAt(b, 'start'))) > 0.01) {
      fail('invalid', 'Kótovat vzdálenost jde jen mezi rovnoběžnými líci');
    }
    return {
      ...base,
      storeyId: refStorey(model, refs[0]),
      kind: 'linear',
      refs,
      ownerRef: p.ownerRef ?? 0,
      offset: p.offset ?? 0,
      ...(p.arc ? { arc: p.arc } : {}),
    };
  }
  if (p.kind === 'length') {
    checkFace(model, p.ref, false);
    if (isOutlineRef(p.ref) && (p.ref.outline !== 'draft' || p.ref.edge === undefined))
      fail('invalid', 'Délka jde jen u hrany 2D kresby (outline draft, edge)');
    const storeyId = refStorey(model, p.ref);
    const measure = p.measure && p.measure !== 'arc' ? { measure: p.measure } : {};
    if (p.measure && p.measure !== 'arc' && !isArcPath(facePath(model, p.ref)))
      fail('invalid', 'Tětivu a poloměr jde kótovat jen u oblouku');
    return { ...base, storeyId, kind: 'length', ref: p.ref, offset: p.offset ?? 500, ...measure };
  }
  const storeyId = wallOf(model, p.wallIds[0]).storeyId;
  wallOf(model, p.wallIds[1]);
  return {
    ...base,
    storeyId,
    kind: 'angular',
    wallIds: p.wallIds,
    ownerRef: p.ownerRef ?? 0,
    radius: p.radius ?? 800,
  };
}

export const dimensionCreate = defineCommand<DimensionCreateParams>({
  name: 'dimension.create',
  label: 'Kóta',
  description:
    'Vytvoří trvalou kótu: vzdálenost dvou rovnoběžných líců (i hran a rohů obrysu desky nebo otvoru ' +
    'v desce, desky D4; hrany a body 2D kresby – outline draft), délku líce stěny nebo úseku 2D kresby (u oblouku i tětivu ' +
    'nebo poloměr), nebo úhel dvou stěn. ' +
    'Kóta je odemčená a patří do aktivní skupiny anotací pohledu.',
  group: 'Kóta',
  icon: 'dimension',
  shortcut: 'D',
  params: {
    oneOf: [
      S.object(
        {
          kind: S.enumOf(['linear'], ''),
          refs: { type: 'array', items: DIM_REF_SCHEMA, minItems: 2, maxItems: 2 },
          ownerRef: owner,
          arc: ARC_SCHEMA,
          ...common,
        },
        ['kind', 'refs'],
      ),
      S.object(
        {
          kind: S.enumOf(['length'], ''),
          ref: DIM_REF_SCHEMA,
          measure: S.enumOf(
            ['arc', 'chord', 'radius', 'diameter'],
            'délka líce / oblouku, tětiva, poloměr, nebo průměr',
          ),
          ...common,
        },
        ['kind', 'ref'],
      ),
      S.object(
        {
          kind: S.enumOf(['angular'], ''),
          wallIds: { type: 'array', items: S.id, minItems: 2, maxItems: 2 },
          ownerRef: owner,
          radius: S.number('mm'),
          annotationLayerId: S.id,
          viewId: S.id,
        },
        ['kind', 'wallIds'],
      ),
    ],
  },
  run(model, p, ctx) {
    const d = buildDimension(model, p, ctx.newId(), annotationLayerFor(model, p));
    if (!Number.isFinite(measureDimension(putDimensions(model, [d]), d)))
      fail('invalid', 'Kótu nelze změřit');
    return { model: putDimensions(model, [d]), created: [d.id] };
  },
});
