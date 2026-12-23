// Přidání popisek nábytku (docs/navrh-editor-popisek.md, kap. 6; Revit Tag / Tag All Not Tagged): vybraným kusům,
// nebo všem – i jen těm, které splní podmínku. Kus, který popisku na tom výkrese už má, další nedostane. Popiska leží
// na středu kusu a obsah bere živě z jeho údajů. Popsat všechen nábytek kusy zároveň očísluje za sebou podle polohy
// (furniture/numbering.ts).
import { DRAFT_DEFAULTS, type DraftItem, type DraftOwner, type DraftShape } from '../../drafting/types.ts';
import { allFurnitureFacts, type FurnitureFacts } from '../../furniture/facts.ts';
import { furnitureInSection, labeledFurniture } from '../../furniture/label-place.ts';
import { numberFurniture, piecesWithTag } from '../../furniture/numbering.ts';
import { orderedInPlan, orderedInSection } from '../../furniture/piece-order.ts';
import { pieceOutline } from '../../furniture/piece-outline.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { meetsCondition } from '../../label/condition.ts';
import { LABEL_TARGET_DEFS, labelField, labelValues } from '../../label/fields.ts';
import type { FieldCondition } from '../../label/types.ts';
import type { Model } from '../../model/types.ts';
import { findWall } from '../../wall/queries.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { conditionOf } from './fields.ts';
import { GROUP, SECTION, TYPE, WHERE } from './params.ts';
import { setPieceType } from './piece-type.ts';

type OwnerOf = (f: FurnitureFacts) => DraftOwner;

function newLabel(
  m: Model,
  f: FurnitureFacts,
  owner: DraftOwner,
  at: Vec2,
  typeId?: Id,
): Omit<DraftItem, 'id'> {
  const shape: DraftShape = withTextDefaults(m, owner, {
    kind: 'label',
    tip: at,
    elbow: at,
    text: '',
    height: ownerTextHeight(m, owner),
    link: { elementId: f.id, ...(typeId && { typeId }) },
  });
  const { pen, lineType } = DRAFT_DEFAULTS;
  return { owner, shape, pen, lineType, color: null, annotationLayerId: draftLayer(m, owner), locked: false };
}

/** Přidá navázanou popisku každému kusu bez popisky; created = id nových popisek. */
function addLabels(
  model: Model,
  pieces: readonly FurnitureFacts[],
  ownerOf: OwnerOf,
  ctx: CommandContext,
  typeId?: Id,
): CommandResult {
  const created: Id[] = [];
  const labeled: Id[] = [];
  let m = model;
  for (const f of pieces) {
    const owner = ownerOf(f);
    const at = pieceOutline(m, f.id, owner)?.center;
    if (!at || labeledFurniture(m, owner).has(f.id)) continue;
    const id = ctx.newId();
    m = putDraft(m, { id, ...newLabel(m, f, owner, at, typeId) });
    created.push(id);
    labeled.push(f.id);
  }
  // Zadaný typ platí popsanému kusu, tedy i jeho popiskám na jiných výkresech.
  return { model: typeId ? setPieceType(m, labeled, typeId) : m, created };
}

const onStorey: OwnerOf = (f) => ({ kind: 'storey', storeyId: f.storeyId });

function ownerFor(m: Model, sectionId: Id | undefined): OwnerOf {
  if (!sectionId) return onStorey;
  if (!m.sections[sectionId]) fail('not-found', `Řez / pohled ${sectionId} neexistuje`);
  return () => ({ kind: 'section', sectionId });
}

export const labelAdd = defineCommand<{ elementIds: Id[]; sectionId?: Id; typeId?: Id }>({
  name: 'label.add',
  label: 'Přidat popisku',
  description:
    'Přidá navázanou popisku každé skříni nebo předmětu z elementIds na střed kusu, v půdorysu, nebo v řezu / ' +
    'pohledu sectionId. Co v ní stojí a jaký má tvar, určuje typ (typeId, jinak výchozí). Odkazová čára se ' +
    'objeví sama po posunu celé popisky mimo kus (label.move). Kus, který popisku na tom výkrese už má, další ' +
    'nedostane. created = nové popisky.',
  group: GROUP,
  params: S.object(
    { elementIds: { type: 'array', items: S.id, minItems: 1 }, sectionId: SECTION, typeId: TYPE },
    ['elementIds'],
  ),
  run(model, p, ctx) {
    if (p.elementIds.some((id) => model.openings[id]))
      fail(
        'invalid',
        'Okna a dveře popisku mají samy; zapíná ji styl pohledu (window.tag, door.label, door.tag)',
      );
    if (p.elementIds.some((id) => findWall(model, id)))
      fail('invalid', 'Stěně přidá popisku wallTag.create, celému podlaží wallTag.tagAll');
    const all = allFurnitureFacts(model);
    const pieces = p.elementIds.map(
      (id) => all.find((f) => f.id === id) ?? fail('not-found', `Skříň ani předmět ${id} neexistuje`),
    );
    return addLabels(model, pieces, ownerFor(model, p.sectionId), ctx, p.typeId);
  },
});

interface AddAll {
  target?: string;
  storeyId?: Id;
  roomId?: Id;
  sectionId?: Id;
  typeId?: Id;
  where?: FieldCondition[];
  onePerMark?: boolean;
}

/** Kusy, které splní všechny podmínky; hodnoty jsou tytéž jako v popisce a ve výpisu. */
function matching(
  m: Model,
  pieces: readonly FurnitureFacts[],
  where: readonly FieldCondition[],
): FurnitureFacts[] {
  return pieces.filter((f) => {
    const row = labelValues(m, 'furniture', f.id);
    return !!row && where.every((c) => meetsCondition(row, c, labelField('furniture', c.field)));
  });
}

/** Z kusů se stejným označením v jedné místnosti jen první; označení, které tam popisku už má, žádný. */
function oncePerMark(
  m: Model,
  pieces: readonly FurnitureFacts[],
  order: readonly Id[],
  ownerOf: OwnerOf,
): FurnitureFacts[] {
  const facts = new Map(allFurnitureFacts(m).map((f) => [f.id, f]));
  const key = (f: FurnitureFacts) => `${f.storeyId}|${f.roomId ?? ''}|${f.mark.toLowerCase()}`;
  const have = pieces[0] ? labeledFurniture(m, ownerOf(pieces[0])) : new Set<Id>();
  const used = new Set(
    [...have].flatMap((id) => {
      const f = facts.get(id);
      return f ? [key(f)] : [];
    }),
  );
  const ids = new Set(pieces.map((f) => f.id));
  return order.flatMap((id) => {
    const f = ids.has(id) ? facts.get(id) : undefined;
    if (!f || used.has(key(f))) return [];
    used.add(key(f));
    return [f];
  });
}

export const labelAddAll = defineCommand<AddAll>({
  name: 'label.addAll',
  label: 'Popsat všechen nábytek',
  description:
    'Popíše všechen nábytek podlaží storeyId (roomId = jen kusy v místnosti), nebo všechen nábytek viditelný ' +
    'v řezu / pohledu sectionId, jako Revit „Tag All Not Tagged“: popisku dostanou jen kusy, které ji na tom ' +
    'výkrese ještě nemají. Popisované kusy zároveň očísluje za sebou podle polohy (A01, A02… bez mezer, stejné ' +
    'skříně jedno číslo): v půdorysu po místnostech a řadách zleva doprava, v řezu / pohledu zleva doprava. ' +
    'Číslo si nechá kus, který popisku už na některém výkrese má, a ručně zapsané označení; nepopsaný kus ' +
    'mimo oblast ustoupí. where = jen kusy, které splní podmínky (skříně vyšší než 2 m: ' +
    '[{field: "Druh", op: "is", value: "atyp"}, {field: "Výška", op: "greater", value: 2000}]); podmínka na ' +
    'označení čísla nemění. onePerMark = stejné označení jen jednou v místnosti. typeId = typ popisky (jinak ' +
    'výchozí). Jeden krok Zpět vrátí čísla i popisky; ' +
    'created = nové popisky.',
  group: GROUP,
  params: S.object(
    {
      target: S.enumOf(['furniture'], 'druh prvku: furniture = nábytek; okna a dveře popisku mají samy'),
      storeyId: S.id,
      roomId: S.id,
      sectionId: SECTION,
      typeId: TYPE,
      where: WHERE,
      onePerMark: {
        type: 'boolean',
        description: 'stejné označení v místnosti popsat jen jednou (výchozí ne)',
      },
    },
    [],
  ),
  run(model, p, ctx) {
    if (!p.storeyId === !p.sectionId)
      fail('invalid-params', 'Zadej storeyId (půdorys), nebo sectionId (řez)');
    if (p.storeyId && !model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    if (p.roomId && !model.rooms[p.roomId]) fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const ownerOf = ownerFor(model, p.sectionId);
    const where = (p.where ?? []).map((w) => conditionOf('furniture', w));
    const seen = p.sectionId ? new Set(furnitureInSection(model, p.sectionId)) : null;
    const inScope = allFurnitureFacts(model).filter(
      (f) => (seen ? seen.has(f.id) : f.storeyId === p.storeyId) && (!p.roomId || f.roomId === p.roomId),
    );
    const pieces = matching(model, inScope, where);
    const ids = pieces.map((f) => f.id);
    const order = p.sectionId ? orderedInSection(model, p.sectionId, ids) : orderedInPlan(model, ids);
    // Podmínka na označení se ptá na čísla, která jsou teď; přečíslování by jí změnilo výsledek.
    const byMark = where.some((c) => c.field === LABEL_TARGET_DEFS.furniture.mark);
    const m = byMark ? model : numberFurniture(model, { order, keep: piecesWithTag(model) });
    const labeled = p.onePerMark ? oncePerMark(m, pieces, order, ownerOf) : pieces;
    return addLabels(m, labeled, ownerOf, ctx, p.typeId);
  },
});
