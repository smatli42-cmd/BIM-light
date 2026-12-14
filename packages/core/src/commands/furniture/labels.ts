// Popisky nábytku jedním příkazem (I1c, připomínka uživatele 2026-12-14; Revit Tag / Tag All Not Tagged):
// přidat popisku vybraným kusům, nebo všem kusům podlaží či místnosti. Kus, který popisku už má, další
// nedostane. Popiska je navázaná (označení), položená vedle kusu (furniture/label-place.ts).
import { DRAFT_DEFAULTS, type DraftShape } from '../../drafting/types.ts';
import { allFurnitureFacts, type FurnitureFacts } from '../../furniture/facts.ts';
import { furnitureLabelPoints, labeledFurniture, storeyScale } from '../../furniture/label-place.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';

const GROUP = 'Nábytek';

/** Přidá navázanou popisku každému kusu bez popisky; created = id nových popisek. */
function addLabels(model: Model, pieces: readonly FurnitureFacts[], newId: () => Id): CommandResult {
  const done = new Set(labeledFurniture(model));
  const created: Id[] = [];
  let m = model;
  for (const f of pieces) {
    if (done.has(f.id)) continue;
    const owner = { kind: 'storey', storeyId: f.storeyId } as const;
    const { tip, elbow } = furnitureLabelPoints(f, storeyScale(m, f.storeyId));
    const shape: DraftShape = withTextDefaults(m, owner, {
      kind: 'label',
      tip,
      elbow,
      text: '',
      height: ownerTextHeight(m, owner),
      link: { elementId: f.id, fields: ['mark'] },
    });
    const id = newId();
    m = putDraft(m, {
      id,
      owner,
      shape,
      pen: DRAFT_DEFAULTS.pen,
      lineType: DRAFT_DEFAULTS.lineType,
      color: null,
      annotationLayerId: draftLayer(m, owner),
      locked: false,
    });
    done.add(f.id);
    created.push(id);
  }
  return { model: m, created };
}

export const furnitureLabelAdd = defineCommand<{ elementIds: Id[] }>({
  name: 'furnitureLabel.add',
  label: 'Přidat popisku',
  description:
    'Přidá navázanou popisku (označení) každé skříni nebo předmětu z elementIds, vedle kusu: hrot do kusu, ' +
    'text mimo obrys, odsazení podle měřítka pohledu. Kus, který popisku už má, další nedostane. ' +
    'created = nové popisky (draft.update upraví údaje).',
  group: GROUP,
  params: S.object({ elementIds: { type: 'array', items: S.id, minItems: 1 } }, ['elementIds']),
  run(model, p, ctx) {
    const all = allFurnitureFacts(model);
    const pieces = p.elementIds.map(
      (id) => all.find((f) => f.id === id) ?? fail('not-found', `Skříň ani předmět ${id} neexistuje`),
    );
    return addLabels(model, pieces, () => ctx.newId());
  },
});

export const furnitureLabelAddAll = defineCommand<{ storeyId: Id; roomId?: Id }>({
  name: 'furnitureLabel.addAll',
  label: 'Popsat všechen nábytek',
  description:
    'Popíše všechen nábytek podlaží storeyId (roomId = jen kusy v místnosti), jako Revit „Tag All Not ' +
    'Tagged“: popisku dostanou jen kusy, které ji ještě nemají. Jeden krok Zpět; created = nové popisky.',
  group: GROUP,
  params: S.object({ storeyId: S.id, roomId: S.id }, ['storeyId']),
  run(model, p, ctx) {
    if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    if (p.roomId && !model.rooms[p.roomId]) fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const pieces = allFurnitureFacts(model).filter(
      (f) => f.storeyId === p.storeyId && (!p.roomId || f.roomId === p.roomId),
    );
    return addLabels(model, pieces, () => ctx.newId());
  },
});

export const FURNITURE_LABEL_COMMANDS = [furnitureLabelAdd, furnitureLabelAddAll] as const;
