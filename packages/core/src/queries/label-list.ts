// Přehled popisek na výkresech pro AI (docs/navrh-editor-popisek.md, kap. 6 a P5): nábytek (vložené popisky), okna,
// dveře a stěny v půdorysu i v řezech a pohledech. Bere tytéž výpočty jako kresba.
import { S } from '../commands/schema.ts';
import { ownedBy } from '../drafting/draw.ts';
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import type { Id } from '../ids/index.ts';
import type { LabelLayout } from '../label/layout.ts';
import { ownerScale } from '../label/owner-scale.ts';
import { labelTypeFor } from '../label/registry.ts';
import { spotTarget, type LabelSpot, type LabelTarget } from '../label/types.ts';
import { openingLabelShown, openingSpots } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { sectionLabeling } from '../section/draw.ts';
import { sectionLabelsOf } from '../section-label/pick.ts';
import { pieceSeen } from '../section-label/section.ts';
import { wallLabel } from '../tag/label.ts';
import { openingLabel } from '../window/opening-label.ts';
import { GROUP, placeOf, point, TARGET } from './label-shared.ts';
import { defineQuery } from './types.ts';

/** Popisky prvků na výkrese (nebo na všech). */
const linked = (m: Model, owner: DraftOwner | null): DraftItem[] =>
  Object.values(m.drafts).filter((d) => isTagShape(d.shape) && (!owner || ownedBy(d, owner)));

/** Co mají popisky nábytku i otvorů společné. */
const rowInfo = (
  m: Model,
  spot: LabelSpot,
  typeId: Id | undefined,
  l: LabelLayout,
  own: boolean | undefined,
) => {
  const { type, from } = labelTypeFor(m.display, spot, typeId);
  return {
    typeId: type.id,
    typeName: type.name,
    from,
    outside: l.outside,
    leader: !!l.leader,
    leaderChoice: own === undefined ? null : own ? 'auto' : 'off',
  };
};

/** Popisky oken a dveří; bez id, kreslí je otvor sám. */
function openingRows(m: Model, storeyId: Id | undefined, elementId: Id | undefined) {
  return Object.values(m.openings).flatMap((o) => {
    if ((storeyId && o.storeyId !== storeyId) || (elementId && o.id !== elementId)) return [];
    const owner: DraftOwner = { kind: 'storey', storeyId: o.storeyId };
    return openingSpots(m, o).flatMap((spot) => {
      const l = openingLabel(m, o, spot, ownerScale(m, owner));
      if (!l) return [];
      return {
        id: null,
        target: spotTarget(spot),
        place: placeOf(spot),
        owner,
        elementId: o.id,
        ...rowInfo(m, spot, o.fill?.labelTypes?.[spot], l.layout, o.fill?.tagLeader),
        rows: l.lines.map((x) => x.text),
        at: point(l.at),
        visible: openingLabelShown(m, o, spot),
        locked: false,
      };
    });
  });
}

/** Kus zakrytý nebo mimo hloubku pohledu popisku v řezu nekreslí. */
function seenInSection(m: Model, sectionId: Id, elementId: Id | undefined): boolean {
  const s = m.sections[sectionId];
  return !!s && !!elementId && pieceSeen(m, s, elementId, sectionLabeling(m, sectionId).sight);
}

function linkedRows(m: Model, owner: DraftOwner | null, elementId: Id | undefined) {
  return linked(m, owner).flatMap((d) => {
    const s = liveDraft(m, d).shape;
    if (!isTagShape(s) || (elementId && s.link?.elementId !== elementId)) return [];
    const l = furnitureTagLayout(s, ownerScale(m, d.owner));
    return {
      id: d.id,
      target: spotTarget(s.link?.spot ?? 'furniture'),
      ...(s.link?.spot && { spot: s.link.spot }),
      owner: d.owner,
      elementId: s.link?.elementId,
      ...rowInfo(m, s.link?.spot ?? 'furniture', s.link?.typeId, l, s.leader),
      rows: tagContent(s).lines.map((x) => x.text),
      at: point(s.elbow),
      ...(d.owner.kind === 'section' && { visible: seenInSection(m, d.owner.sectionId, s.link?.elementId) }),
      locked: d.locked,
    };
  });
}

/** Značky stěn; posouvá je wallTag.move. */
function wallRows(m: Model, storeyId: Id | undefined, elementId: Id | undefined) {
  return Object.values(m.wallTags).flatMap((t) => {
    if ((storeyId && t.storeyId !== storeyId) || (elementId && t.wallId !== elementId)) return [];
    const owner: DraftOwner = { kind: 'storey', storeyId: t.storeyId };
    const l = wallLabel(m, t, ownerScale(m, owner));
    if (!l) return [];
    return {
      id: t.id,
      target: 'wall',
      owner,
      elementId: t.wallId,
      typeId: l.type.id,
      typeName: l.type.name,
      from: l.from,
      rows: l.lines.map((x) => x.text),
      at: point(l.at),
      side: t.side,
      locked: false,
    };
  });
}

/** Popisky, které v řezu a pohledu kreslí okno, dveře a řezaná stěna sama (jen ty, které výkres ukazuje). */
function sectionRows(m: Model, sectionId: Id, elementId: Id | undefined) {
  return sectionLabelsOf(m, sectionId).flatMap((l) => {
    if (elementId && l.elementId !== elementId) return [];
    const target = spotTarget(l.spot);
    return {
      id: null,
      target,
      ...(target !== 'wall' && { place: placeOf(l.spot) }),
      owner: { kind: 'section', sectionId },
      elementId: l.elementId,
      typeId: l.type.id,
      typeName: l.type.name,
      from: l.from,
      outside: l.layout.outside,
      leader: !!l.layout.leader,
      rows: l.lines.map((x) => x.text),
      at: point(l.at),
      moved: l.moved,
      visible: true,
      locked: false,
    };
  });
}

interface ListParams {
  storeyId?: Id;
  sectionId?: Id;
  elementId?: Id;
  target?: LabelTarget;
}

export const labelList = defineQuery<ListParams, unknown>({
  name: 'label.list',
  label: 'Popisky prvků',
  description:
    'Popisky navázané na prvky (volitelně jen půdorys storeyId, řez / pohled sectionId, prvek elementId nebo druh ' +
    'target): id, elementId, typ (from: own = vlastní, default = výchozí projektu), řádky textu, střed at, outside = ' +
    'celá popiska je mimo prvek, leader = kreslí se odkazová čára, leaderChoice = volba u popisky (auto / off / ' +
    'null = podle typu). Popisky oken a dveří mají id null (patří otvoru, měň je přes elementIds), place (tag = před ' +
    'lícem, axis = v ose dveří) a visible = kreslí je některý půdorys podlaží. Značky stěn (target wall) mají side = strana stěny, posouvá je wallTag.move. ' +
    'Se sectionId i popisky oken, dveří a řezaných stěn, které výkres kreslí (zapíná je styl: window.viewTag, ' +
    'door.viewTag, door.viewLabel, wall.sectionTag); moved = posunuté přes label.move. Popiska nábytku v řezu má ' +
    'visible = kus je tam vidět. Popisky základů (target footing, spot = footing popis, footing.level výšky, ' +
    'footing.earth zemnicí pásek) jsou v půdorysu základů, doplní je foundation.annotate.',
  group: GROUP,
  params: S.object({ storeyId: S.id, sectionId: S.id, elementId: S.id, target: TARGET }, []),
  run(m, p) {
    const owner: DraftOwner | null = p.storeyId
      ? { kind: 'storey', storeyId: p.storeyId }
      : p.sectionId
        ? { kind: 'section', sectionId: p.sectionId }
        : null;
    const rows = [
      ...linkedRows(m, owner, p.elementId),
      ...(p.sectionId
        ? sectionRows(m, p.sectionId, p.elementId)
        : [...openingRows(m, p.storeyId, p.elementId), ...wallRows(m, p.storeyId, p.elementId)]),
    ];
    return rows.filter((r) => !p.target || r.target === p.target);
  },
});
