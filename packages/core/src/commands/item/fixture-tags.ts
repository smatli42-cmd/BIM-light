// Příkaz fixture.tag (docs/navrh-zarizovaci-predmety, maketa „Štítky – WC1, U1, S1“; Z6): štítky předmětů místnosti
// v půdorysu. Popiska je stejná jako u nábytku (label.move, label.setType…), předmět se štítkem další nedostane.
import { DRAFT_DEFAULTS, type DraftItem, type DraftShape } from '../../drafting/types.ts';
import { fixtureTags, roomFixtures, tagPoint } from '../../fixture/tags.ts';
import { pieceFootprint } from '../../furniture/facts.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { ownerScale } from '../../label/owner-scale.ts';
import type { Model } from '../../model/types.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';
import { roomOf } from '../room/room.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const labelOf = (d: DraftItem) => (d.shape.kind === 'label' ? d.shape : null);

function newTag(m: Model, id: Id, storeyId: Id, elementId: Id, at: Vec2): DraftItem {
  const owner = { kind: 'storey', storeyId } as const;
  const shape: DraftShape = withTextDefaults(m, owner, {
    ...{ kind: 'label', elbow: at, text: '', height: ownerTextHeight(m, owner) },
    tip: pieceFootprint(m, elementId)?.center ?? at,
    link: { elementId, spot: 'fixture' },
  });
  const { pen, lineType } = DRAFT_DEFAULTS;
  return {
    id,
    owner,
    shape,
    pen,
    lineType,
    color: null,
    annotationLayerId: draftLayer(m, owner),
    locked: false,
  };
}

export const fixtureTag = defineCommand<{ roomId: Id; remove?: boolean }>({
  name: 'fixture.tag',
  label: 'Štítky zařizovacích předmětů',
  description:
    'Dá v půdorysu každému zařizovacímu předmětu místnosti roomId štítek s označením typu (WC1, U1, SP1, PR1) před ' +
    'předmět, u sprchy a vany na její plochu. Předmět, který štítek má, další nedostane. Štítek jde s předmětem, posune ' +
    'ho label.move, vzhled mění labelType.update typu druhu fixture, označení itemType.update › mark. remove = true ' +
    'štítky místnosti smaže (zamčené zůstanou). Vrací id nových štítků.',
  group: 'Nábytek',
  examples: [{ roomId: 'ROOM_ID' }, { roomId: 'ROOM_ID', remove: true }],
  params: S.object(
    { roomId: S.id, remove: { type: 'boolean', description: 'jen smazat štítky místnosti' } },
    ['roomId'],
  ),
  run(model, p, ctx) {
    const room = roomOf(model, p.roomId);
    const have = fixtureTags(model, room);
    if (p.remove) {
      const gone = new Set(have.filter((d) => !d.locked).map((d) => d.id));
      const drafts = Object.fromEntries(Object.entries(model.drafts).filter(([id]) => !gone.has(id)));
      return { model: gone.size ? { ...model, drafts } : model };
    }
    const items = roomFixtures(model, room);
    if (!items.length) fail('invalid', 'V místnosti není žádný zařizovací předmět');
    const tagged = new Set(have.map((d) => labelOf(d)?.link?.elementId));
    const taken = have.flatMap((d) => labelOf(d)?.elbow ?? []);
    const scale = ownerScale(model, { kind: 'storey', storeyId: room.storeyId });
    const created: Id[] = [];
    let m = model;
    for (const it of items) {
      const at = tagged.has(it.id) ? null : tagPoint(m, it, room, taken, scale);
      if (!at) continue;
      const id = ctx.newId();
      m = putDraft(m, newTag(m, id, room.storeyId, it.id, at));
      taken.push(at);
      created.push(id);
    }
    return { model: m, created };
  },
});
