// Dotazy k popiskám prvků pro AI (docs/navrh-editor-popisek.md, kap. 6): typy s použitím, pole pro řádky, obrázek
// typu na zvoleném prvku a přehled popisek na výkresech.
import { S } from '../commands/schema.ts';
import { ownedBy } from '../drafting/draw.ts';
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { FIELD_OP_NAMES } from '../label/condition.ts';
import { composeLines } from '../label/compose.ts';
import { labelFieldGroups, labelValues } from '../label/fields.ts';
import { layoutLabel, type LabelLayout } from '../label/layout.ts';
import { ownerScale } from '../label/owner-scale.ts';
import { defaultSpotsOf, labelTypeFor, labelTypesFor, labelTypesOf } from '../label/registry.ts';
import { rowAsText } from '../label/row-text.ts';
import {
  LABEL_TARGETS,
  labelTextHeight,
  spotTarget,
  type LabelSpot,
  type LabelTarget,
  type LabelType,
} from '../label/types.ts';
import { labelTypeUsage, openingLabelShown, openingSpots } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { wallLabel } from '../tag/label.ts';
import { openingLabel } from '../window/opening-label.ts';
import { defineQuery } from './types.ts';

const TARGET = S.enumOf(
  LABEL_TARGETS,
  'druh prvku: furniture = nábytek, window = okna, door = dveře, wall = stěny',
);
const GROUP = 'Popisky';
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Místo popisky v parametru `place`; jen dveře mají místa dvě. */
const placeOf = (s: LabelSpot) => (s === 'door.label' ? 'axis' : 'tag');

function typeInfo(m: Model, t: LabelType) {
  const use = labelTypeUsage(m, t.id);
  const spots = defaultSpotsOf(m.display, t);
  return {
    id: t.id,
    name: t.name,
    target: t.target,
    isDefault: spots.length > 0,
    ...(t.target === 'door' && { defaultPlaces: spots.map(placeOf) }),
    rows: t.rows.map((r) => ({
      text: rowAsText(t.target, r),
      place: r.place ?? 'in',
      ...(r.height && { height: r.height }),
      ...(r.bold !== undefined && { bold: r.bold }),
      ...(r.when && { when: r.when }),
      parts: r.parts,
    })),
    lineAfter: t.lineAfter,
    empty: t.empty,
    shape: t.shape,
    size: t.size.mm,
    textHeight: r1(labelTextHeight(t)),
    text: t.text,
    pen: t.pen,
    leader: t.leader,
    usage: { labels: use.count, ...(use.hidden && { hidden: use.hidden }), drawings: use.places },
  };
}

export const labelTypeList = defineQuery<{ target?: LabelTarget }, unknown>({
  name: 'labelType.list',
  label: 'Typy popisek',
  description:
    'Typy popisek nábytku, oken, dveří a stěn v projektu: id, název, isDefault (výchozí pro druh; u dveří defaultPlaces: ' +
    'axis = v ose dveří, tag = kolečko), řádky (text s poli v závorkách, umístění), tvar, velikost a písmo v mm na ' +
    'papíře, pero, odkazová čára a usage (kolik popisek typ používá a na kterých výkresech; hidden = kolik jich ' +
    'styly teď nekreslí). Změna labelType.update, výběr typu label.setType, výchozí labelType.setDefault.',
  group: GROUP,
  params: S.object({ target: TARGET }, []),
  run: (m, p) =>
    LABEL_TARGETS.filter((t) => !p.target || t === p.target)
      .flatMap((t) => labelTypesFor(m.display, t))
      .map((t) => typeInfo(m, t)),
});

export const labelTypeFields = defineQuery<{ target?: LabelTarget; elementId?: Id }, unknown>({
  name: 'labelType.fields',
  label: 'Pole popisky',
  description:
    'Pole, která jde dát do řádku popisky (stejná jako ve výpisu nábytku, u oken, dveří a stěn v jejich výkazu): klíč, název, jednotka, skupina a podle ' +
    'čeho se dá zapsat podmínka řádku. S elementId i hodnota u toho prvku.',
  group: GROUP,
  params: S.object({ target: TARGET, elementId: S.id }, []),
  run(m, { target = 'furniture', elementId }) {
    const values = elementId ? labelValues(m, target, elementId) : null;
    return {
      fields: labelFieldGroups(target).flatMap((g) =>
        g.fields.map((f) => ({
          key: f.key,
          label: f.label,
          unit: f.unit,
          group: g.name,
          ...(values && { value: values[f.key] ?? '' }),
        })),
      ),
      conditions: FIELD_OP_NAMES,
    };
  },
});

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
const point = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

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

function furnitureRows(m: Model, owner: DraftOwner | null, elementId: Id | undefined) {
  return linked(m, owner).flatMap((d) => {
    const s = liveDraft(m, d).shape;
    if (!isTagShape(s) || (elementId && s.link?.elementId !== elementId)) return [];
    const l = furnitureTagLayout(s, ownerScale(m, d.owner));
    return {
      id: d.id,
      target: 'furniture',
      owner: d.owner,
      elementId: s.link?.elementId,
      ...rowInfo(m, 'furniture', s.link?.typeId, l, s.leader),
      rows: tagContent(s).lines.map((x) => x.text),
      at: point(s.elbow),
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
    'lícem, axis = v ose dveří) a visible = kreslí je některý půdorys podlaží. Značky stěn (target wall) mají side = strana stěny, posouvá je wallTag.move.',
  group: GROUP,
  params: S.object({ storeyId: S.id, sectionId: S.id, elementId: S.id, target: TARGET }, []),
  run(m, p) {
    const owner: DraftOwner | null = p.storeyId
      ? { kind: 'storey', storeyId: p.storeyId }
      : p.sectionId
        ? { kind: 'section', sectionId: p.sectionId }
        : null;
    const rows = [
      ...furnitureRows(m, owner, p.elementId),
      // V řezu a pohledu se popisky oken, dveří a stěn nekreslí.
      ...(p.sectionId
        ? []
        : [...openingRows(m, p.storeyId, p.elementId), ...wallRows(m, p.storeyId, p.elementId)]),
    ];
    return rows.filter((r) => !p.target || r.target === p.target);
  },
});

export const labelTypePreview = defineQuery<{ typeId: Id; elementId: Id }, unknown>({
  name: 'labelType.preview',
  label: 'Náhled typu popisky',
  description:
    'Jak typ popisky vyjde na zvoleném prvku: řádky textu a rozměry popisky v mm na papíře (width × height, ' +
    'radius = jen kolečko; null = ovál nebo jiný tvar). Nic nemění.',
  group: GROUP,
  params: S.object({ typeId: S.id, elementId: S.id }, ['typeId', 'elementId']),
  run(m, p) {
    const type = labelTypesOf(m.display)[p.typeId];
    const values = type && labelValues(m, type.target, p.elementId);
    if (!type || !values) return { error: type ? 'Prvek neexistuje' : 'Typ popisky neexistuje' };
    const lines = composeLines(type, values);
    const l = layoutLabel({ type, lines, at: { x: 0, y: 0 }, piece: null }, 1);
    const pts = l.areas.flat();
    const span = (v: number[]) => r1(Math.max(...v) - Math.min(...v));
    return {
      rows: lines.map((x) => ({ text: x.text, place: x.place, height: r1(x.height) })),
      width: span(pts.map((q) => q.x)),
      height: span(pts.map((q) => q.y)),
      radius: l.radius === null ? null : r1(l.radius),
    };
  },
});

export const LABEL_QUERIES = [labelTypeList, labelTypeFields, labelList, labelTypePreview] as const;
