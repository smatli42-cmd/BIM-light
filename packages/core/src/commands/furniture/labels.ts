// Popisky nábytku jedním příkazem (I1c, připomínka uživatele 2026-12-14; Revit Tag / Tag All Not Tagged):
// přidat popisku vybraným kusům, nebo všem kusům podlaží, místnosti či řezu / pohledu. Kus, který popisku na
// tom výkrese už má, další nedostane. Popiska je navázaná (označení v kolečku) a leží na středu kusu. Popsat
// všechen nábytek kusy zároveň očísluje za sebou podle polohy (furniture/numbering.ts).
import { DRAFT_DEFAULTS, type DraftOwner, type DraftShape } from '../../drafting/types.ts';
import { allFurnitureFacts, type FurnitureFacts } from '../../furniture/facts.ts';
import { furnitureInSection, labeledFurniture } from '../../furniture/label-place.ts';
import { numberFurniture, piecesWithTag } from '../../furniture/numbering.ts';
import { orderedInPlan, orderedInSection } from '../../furniture/piece-order.ts';
import { pieceOutline } from '../../furniture/piece-outline.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';

const GROUP = 'Nábytek';

/** Přidá navázanou popisku každému kusu bez popisky; created = id nových popisek. */
function addLabels(
  model: Model,
  pieces: readonly FurnitureFacts[],
  ownerOf: (f: FurnitureFacts) => DraftOwner,
  newId: () => Id,
): CommandResult {
  const created: Id[] = [];
  let m = model;
  for (const f of pieces) {
    const owner = ownerOf(f);
    const at = pieceOutline(m, f.id, owner)?.center;
    if (!at || labeledFurniture(m, owner).has(f.id)) continue;
    const shape: DraftShape = withTextDefaults(m, owner, {
      kind: 'label',
      tip: at,
      elbow: at,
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
    created.push(id);
  }
  return { model: m, created };
}

const onStorey = (f: FurnitureFacts): DraftOwner => ({ kind: 'storey', storeyId: f.storeyId });

function sectionOwner(m: Model, sectionId: Id): DraftOwner {
  if (!m.sections[sectionId]) fail('not-found', `Řez / pohled ${sectionId} neexistuje`);
  return { kind: 'section', sectionId };
}

const SECTION = { ...S.id, description: 'řez / pohled, do kterého popisky patří; chybí = půdorys podlaží' };

export const furnitureLabelAdd = defineCommand<{ elementIds: Id[]; sectionId?: Id }>({
  name: 'furnitureLabel.add',
  label: 'Přidat popisku',
  description:
    'Přidá navázanou popisku každé skříni nebo předmětu z elementIds: kolečko s označením na středu kusu, ' +
    'v půdorysu, nebo v řezu / pohledu sectionId. Odkazová čára se objeví sama po posunu kolečka mimo kus ' +
    '(selection.move s draftIds; vypne ji draft.update › leader: false). Kus, který popisku na tom výkrese už ' +
    'má, další nedostane. created = nové popisky (draft.update upraví údaje).',
  group: GROUP,
  params: S.object({ elementIds: { type: 'array', items: S.id, minItems: 1 }, sectionId: SECTION }, [
    'elementIds',
  ]),
  run(model, p, ctx) {
    const all = allFurnitureFacts(model);
    const pieces = p.elementIds.map(
      (id) => all.find((f) => f.id === id) ?? fail('not-found', `Skříň ani předmět ${id} neexistuje`),
    );
    const section = p.sectionId ? sectionOwner(model, p.sectionId) : null;
    return addLabels(
      model,
      pieces,
      (f) => section ?? onStorey(f),
      () => ctx.newId(),
    );
  },
});

export const furnitureLabelAddAll = defineCommand<{ storeyId?: Id; roomId?: Id; sectionId?: Id }>({
  name: 'furnitureLabel.addAll',
  label: 'Popsat všechen nábytek',
  description:
    'Popíše všechen nábytek podlaží storeyId (roomId = jen kusy v místnosti), nebo všechen nábytek viditelný ' +
    'v řezu / pohledu sectionId, jako Revit „Tag All Not Tagged“: popisku dostanou jen kusy, které ji na tom ' +
    'výkrese ještě nemají. Popisované kusy zároveň očísluje za sebou podle polohy (A01, A02… bez mezer, stejné ' +
    'skříně jedno číslo): v půdorysu po místnostech a řadách zleva doprava, v řezu / pohledu zleva doprava. ' +
    'Číslo si nechá kus, který popisku už na některém výkrese má, a ručně zapsané označení; nepopsaný kus ' +
    'mimo oblast ustoupí. Jeden krok Zpět vrátí čísla i popisky; created = nové popisky.',
  group: GROUP,
  params: S.object({ storeyId: S.id, roomId: S.id, sectionId: SECTION }, []),
  run(model, p, ctx) {
    if (!p.storeyId === !p.sectionId)
      fail('invalid-params', 'Zadej storeyId (půdorys), nebo sectionId (řez)');
    if (p.storeyId && !model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    if (p.roomId && !model.rooms[p.roomId]) fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const section = p.sectionId ? sectionOwner(model, p.sectionId) : null;
    const seen = p.sectionId ? new Set(furnitureInSection(model, p.sectionId)) : null;
    const pieces = allFurnitureFacts(model).filter(
      (f) => (seen ? seen.has(f.id) : f.storeyId === p.storeyId) && (!p.roomId || f.roomId === p.roomId),
    );
    const ids = pieces.map((f) => f.id);
    const order = p.sectionId ? orderedInSection(model, p.sectionId, ids) : orderedInPlan(model, ids);
    return addLabels(
      numberFurniture(model, { order, keep: piecesWithTag(model) }),
      pieces,
      (f) => section ?? onStorey(f),
      () => ctx.newId(),
    );
  },
});

export const FURNITURE_LABEL_COMMANDS = [furnitureLabelAdd, furnitureLabelAddAll] as const;
