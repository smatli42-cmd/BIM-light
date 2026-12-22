// Popisky prvků na výkrese (docs/navrh-editor-popisek.md, kap. 6; Revit Tag / Tag All Not Tagged): přidat
// vybraným kusům nebo všem, změnit typ, posunout a volba odkazové čáry. Kus, který popisku na tom výkrese už
// má, další nedostane. Popiska leží na středu kusu a obsah bere živě z jeho údajů. Popsat všechen nábytek kusy
// zároveň očísluje za sebou podle polohy (furniture/numbering.ts).
import {
  DRAFT_DEFAULTS,
  type DraftItem,
  type DraftOwner,
  type DraftShape,
  type LabelLink,
} from '../../drafting/types.ts';
import { allFurnitureFacts, type FurnitureFacts } from '../../furniture/facts.ts';
import { furnitureInSection, labeledFurniture } from '../../furniture/label-place.ts';
import { numberFurniture, piecesWithTag } from '../../furniture/numbering.ts';
import { orderedInPlan, orderedInSection } from '../../furniture/piece-order.ts';
import { pieceOutline } from '../../furniture/piece-outline.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { labelTypesOf } from '../../label/registry.ts';
import type { Model } from '../../model/types.ts';
import { findWall } from '../../wall/queries.ts';
import { draftLayer, ownerTextHeight, putDraft, withTextDefaults } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { labeledOpenings, PLACE, setOpeningLeader, setOpeningType, type PlaceParam } from './opening-type.ts';
import { setPieceType } from './piece-type.ts';
import { selectedWallTags, setWallTagType } from './wall-type.ts';

const GROUP = 'Popisky';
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

const SECTION = { ...S.id, description: 'řez / pohled, do kterého popisky patří; chybí = půdorys podlaží' };
const TYPE = { ...S.id, description: 'typ popisky (labelType.list); chybí = výchozí typ projektu' };
const LABELS = { type: 'array', items: S.id, minItems: 1, description: 'popisky (label.list)' } as const;
const ELEMENTS = {
  type: 'array',
  items: S.id,
  minItems: 1,
  description: 'prvky: jejich popisky na všech výkresech',
} as const;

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
    'mimo oblast ustoupí. typeId = typ popisky (jinak výchozí). Jeden krok Zpět vrátí čísla i popisky; ' +
    'created = nové popisky.',
  group: GROUP,
  params: S.object(
    {
      target: S.enumOf(['furniture'], 'druh prvku: furniture = nábytek; okna a dveře popisku mají samy'),
      storeyId: S.id,
      roomId: S.id,
      sectionId: SECTION,
      typeId: TYPE,
    },
    [],
  ),
  run(model, p, ctx) {
    if (!p.storeyId === !p.sectionId)
      fail('invalid-params', 'Zadej storeyId (půdorys), nebo sectionId (řez)');
    if (p.storeyId && !model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    if (p.roomId && !model.rooms[p.roomId]) fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const ownerOf = ownerFor(model, p.sectionId);
    const seen = p.sectionId ? new Set(furnitureInSection(model, p.sectionId)) : null;
    const pieces = allFurnitureFacts(model).filter(
      (f) => (seen ? seen.has(f.id) : f.storeyId === p.storeyId) && (!p.roomId || f.roomId === p.roomId),
    );
    const ids = pieces.map((f) => f.id);
    const order = p.sectionId ? orderedInSection(model, p.sectionId, ids) : orderedInPlan(model, ids);
    const numberedModel = numberFurniture(model, { order, keep: piecesWithTag(model) });
    return addLabels(numberedModel, pieces, ownerOf, ctx, p.typeId);
  },
});

type LinkedLabel = DraftItem & { shape: DraftShape & { kind: 'label'; link: LabelLink } };
const isLinked = (d: DraftItem): d is LinkedLabel => d.shape.kind === 'label' && !!d.shape.link;

/** Vybrané popisky (id popisek, nebo prvků). */
function linkedLabels(m: Model, p: { labelIds?: Id[]; elementIds?: Id[] }): LinkedLabel[] {
  if (!p.labelIds === !p.elementIds) fail('invalid-params', 'Zadej labelIds, nebo elementIds');
  const all = p.labelIds
    ? p.labelIds.map((id) => {
        const d = m.drafts[id];
        return d && isLinked(d) ? d : fail('not-found', `Popiska prvku ${id} neexistuje`);
      })
    : Object.values(m.drafts)
        .filter(isLinked)
        .filter((d) => p.elementIds?.includes(d.shape.link.elementId));
  if (!all.length) fail('not-found', 'Prvky nemají popisku (label.add)');
  return all;
}

/** Popisky, které se mají pohnout nebo změnit čáru: zamčená ne. */
function targets(m: Model, p: { labelIds?: Id[]; elementIds?: Id[] }): LinkedLabel[] {
  const all = linkedLabels(m, p);
  if (all.some((d) => d.locked)) fail('lock-violation', 'Popiska je zamčená');
  return all;
}

const change = (
  m: Model,
  list: readonly LinkedLabel[],
  edit: (d: LinkedLabel) => DraftItem,
): CommandResult => ({
  model: list.reduce((x, d) => putDraft(x, edit(d)), m),
});

/** Výběr v parametrech: okna, dveře a značky stěn zvlášť, zbytek jsou kusy s vloženou popiskou. */
function split(m: Model, p: { labelIds?: Id[]; elementIds?: Id[] }) {
  const openings = labeledOpenings(m, p.elementIds ?? []);
  const tags = selectedWallTags(m, [...(p.labelIds ?? []), ...(p.elementIds ?? [])]);
  const rest = p.elementIds?.filter((id) => !m.openings[id] && !findWall(m, id));
  const labels = p.labelIds?.filter((id) => !m.wallTags[id]);
  const only = openings.length + tags.length > 0 && !rest?.length && !labels?.length;
  const pieces = { ...(labels && { labelIds: labels }), ...(rest && { elementIds: rest }) };
  return { openings, tags, pieces: only ? null : pieces };
}

export const labelSetType = defineCommand<{
  labelIds?: Id[];
  elementIds?: Id[];
  typeId: Id | null;
  place?: PlaceParam;
}>({
  name: 'label.setType',
  label: 'Změnit typ popisky',
  description:
    'Dá prvkům (elementIds, nebo podle jejich popisek labelIds) vlastní typ popisky; null = zpět na výchozí typ ' +
    'projektu. Prvek má na všech výkresech stejnou popisku, změní se tedy všechny jeho popisky. elementIds smí být ' +
    'i okna, dveře a stěny se značkou (typ musí být jejich druhu, u dveří place = které místo). Ostatních popisek se nedotkne; ' +
    'vzhled všech najednou mění labelType.update.',
  group: GROUP,
  params: S.object(
    {
      labelIds: LABELS,
      elementIds: ELEMENTS,
      typeId: { oneOf: [S.id, { type: 'null' }], description: TYPE.description },
      place: PLACE,
    },
    ['typeId'],
  ),
  run(model, p) {
    const type = p.typeId ? labelTypesOf(model.display)[p.typeId] : undefined;
    if (p.typeId && !type) fail('not-found', `Typ popisky ${p.typeId} neexistuje (labelType.list)`);
    const { openings, tags, pieces } = split(model, p);
    const m = setWallTagType(setOpeningType(model, openings, p.place, p.typeId), tags, p.typeId);
    if (!pieces) return { model: m };
    const ids = linkedLabels(m, pieces).map((d) => d.shape.link.elementId);
    if (type && type.target !== 'furniture')
      fail('invalid', `Typ popisky „${type.name}“ je pro jiný druh prvku`);
    return { model: setPieceType(m, ids, p.typeId) };
  },
});

export const labelMove = defineCommand<{ labelIds: Id[]; offset: Vec2 | null }>({
  name: 'label.move',
  label: 'Posunout popisku',
  description:
    'Postaví popisku na offset od středu jejího prvku (mm výkresu, x doprava, y nahoru); null = zpátky na střed ' +
    'prvku. Odkazová čára se objeví sama, když je celá popiska mimo obrys prvku.',
  group: GROUP,
  params: S.object({ labelIds: LABELS, offset: { oneOf: [S.point, { type: 'null' }] } }, [
    'labelIds',
    'offset',
  ]),
  run(model, p) {
    if (p.labelIds.some((id) => model.wallTags[id]))
      fail('invalid', 'Značku stěny posune wallTag.move (podél stěny, na druhou stranu)');
    const { x, y } = p.offset ?? { x: 0, y: 0 };
    return change(model, targets(model, p), (d) => {
      const at = pieceOutline(model, d.shape.link.elementId, d.owner)?.center ?? d.shape.tip;
      return { ...d, shape: { ...d.shape, tip: at, elbow: { x: at.x + x, y: at.y + y } } };
    });
  },
});

export const labelSetLeader = defineCommand<{
  labelIds?: Id[];
  elementIds?: Id[];
  leader: 'auto' | 'off' | null;
}>({
  name: 'label.setLeader',
  label: 'Odkazová čára popisky',
  description:
    'Odkazová čára jen u těchto popisek: auto = sama, když je celá popiska mimo prvek, off = nikdy, null = podle ' +
    'typu popisky. elementIds smí být i okna a dveře (čára jejich kolečka s označením).',
  group: GROUP,
  params: S.object(
    {
      labelIds: LABELS,
      elementIds: ELEMENTS,
      leader: { oneOf: [S.enumOf(['auto', 'off'], 'automaticky / nikdy'), { type: 'null' }] },
    },
    ['leader'],
  ),
  run(model, p) {
    const { openings, tags, pieces } = split(model, p);
    if (tags.length) fail('invalid', 'Značka stěny stojí u líce, odkazovou čáru nemá');
    const m = setOpeningLeader(model, openings, p.leader);
    if (!pieces) return { model: m };
    return change(m, targets(m, pieces), (d) => {
      const { leader: _old, ...shape } = d.shape;
      return { ...d, shape: { ...shape, ...(p.leader && { leader: p.leader === 'auto' }) } };
    });
  },
});

export const LABEL_COMMANDS = [labelAdd, labelAddAll, labelSetType, labelMove, labelSetLeader] as const;
