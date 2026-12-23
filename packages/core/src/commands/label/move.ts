// Posun popisky od středu jejího prvku (docs/navrh-editor-popisek.md, kap. 6 a P5): popiska nábytku je vložená do
// výkresu a posouvá se sama, popisky oken, dveří a stěn v řezu a pohledu kreslí prvek a posun drží výkres.
import { pieceOutline } from '../../furniture/piece-outline.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { withLabelOffset } from '../../section-label/offsets.ts';
import { LABEL_SPOTS } from '../../label/types.ts';
import type { SectionSpot } from '../../section-label/types.ts';
import type { Model } from '../../model/types.ts';
import { putDraft } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { putSection, sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { fillKind } from '../../window/tags.ts';
import { targets, type LinkedLabel } from './linked.ts';
import { PLACE, spotOf, type PlaceParam } from './opening-type.ts';
import { GROUP, LABELS } from './params.ts';
import { findWall } from '../../wall/queries.ts';

interface MoveParams {
  labelIds?: Id[];
  elementIds?: Id[];
  sectionId?: Id;
  place?: PlaceParam;
  offset: Vec2 | null;
}

/** Místa popisky okna, dveří nebo stěny; prázdné = kus nábytku. Zpátky jdou bez `place` obě místa dveří. */
function ownSpots(m: Model, id: Id, { place, offset }: MoveParams): readonly SectionSpot[] {
  const o = m.openings[id];
  if (o) {
    const kind = fillKind(m, o) ?? fail('invalid', `Otvor ${id} nemá okno ani dveře, popisku nemá`);
    if (!offset && !place) return LABEL_SPOTS[kind] as readonly SectionSpot[];
    return [spotOf(kind, place) as SectionSpot];
  }
  return findWall(m, id) ? ['wall'] : [];
}

/** Popisky, které v řezu kreslí prvek sám. */
function moveOwn(m: Model, p: MoveParams, own: readonly (readonly [Id, SectionSpot])[]): Model {
  if (!own.length) return m;
  if (!p.sectionId)
    fail(
      'invalid-params',
      'Zadej sectionId; v půdorysu popisku okna a dveří posune opening.setTagOffset, značku stěny wallTag.move',
    );
  const s = own.reduce((x, [id, spot]) => withLabelOffset(x, id, spot, p.offset), sectionOf(m, p.sectionId));
  return putSection(m, s);
}

function movePiece(m: Model, d: LinkedLabel, offset: Vec2 | null): Model {
  const { x, y } = offset ?? { x: 0, y: 0 };
  const at = pieceOutline(m, d.shape.link.elementId, d.owner)?.center ?? d.shape.tip;
  return putDraft(m, { ...d, shape: { ...d.shape, tip: at, elbow: { x: at.x + x, y: at.y + y } } });
}

export const labelMove = defineCommand<MoveParams>({
  name: 'label.move',
  label: 'Posunout popisku',
  description:
    'Postaví popisku na offset od středu jejího prvku (mm výkresu, x doprava, y nahoru); null = zpátky na výchozí ' +
    'místo (bez place u dveří obě místa). Odkazová čára se objeví sama, když je celá popiska mimo obrys prvku. Popisky nábytku vybírá labelIds, ' +
    'popisky oken, dveří a stěn v řezu / pohledu elementIds se sectionId (u dveří place). Posun platí jen v tom ' +
    'výkrese a popiska jde dál s prvkem. V půdorysu okna a dveře posouvá opening.setTagOffset, stěny wallTag.move.',
  group: GROUP,
  params: S.object(
    {
      labelIds: LABELS,
      elementIds: {
        type: 'array',
        items: S.id,
        minItems: 1,
        description: 'prvky, jejichž popiska se posune',
      },
      sectionId: { ...S.id, description: 'řez / pohled, ve kterém se popiska posune' },
      place: PLACE,
      offset: { oneOf: [S.point, { type: 'null' }] },
    },
    ['offset'],
  ),
  run(model, p) {
    if (!p.labelIds === !p.elementIds) fail('invalid-params', 'Zadej labelIds, nebo elementIds');
    if (p.labelIds?.some((id) => model.wallTags[id]))
      fail('invalid', 'Značku stěny posune wallTag.move (podél stěny, na druhou stranu)');
    const spots = (p.elementIds ?? []).map((id) => [id, ownSpots(model, id, p)] as const);
    const own = spots.flatMap(([id, all]) => all.map((spot) => [id, spot] as const));
    const pieces = spots.flatMap(([id, all]) => (all.length ? [] : [id]));
    const m = moveOwn(model, p, own);
    if (!p.labelIds && !pieces.length) return { model: m };
    const here = targets(m, p.labelIds ? { labelIds: p.labelIds } : { elementIds: pieces }).filter(
      ({ owner }) => !p.sectionId || (owner.kind === 'section' && owner.sectionId === p.sectionId),
    );
    if (!here.length) fail('not-found', 'Prvky v tom výkresu popisku nemají (label.add)');
    return { model: here.reduce((x, d) => movePiece(x, d, p.offset), m) };
  },
});
