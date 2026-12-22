// Dotazy k popiskám prvků pro AI (docs/navrh-editor-popisek.md, kap. 6): typy s použitím, pole pro řádky, obrázek
// typu na zvoleném prvku a přehled popisek na výkresech.
import { S } from '../commands/schema.ts';
import { ownedBy } from '../drafting/draw.ts';
import type { DraftItem, DraftOwner } from '../drafting/types.ts';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import type { Id } from '../ids/index.ts';
import { FIELD_OP_NAMES } from '../label/condition.ts';
import { composeLines } from '../label/compose.ts';
import { labelFieldGroups, labelValues } from '../label/fields.ts';
import { layoutLabel } from '../label/layout.ts';
import { ownerScale } from '../label/owner-scale.ts';
import { defaultLabelType, labelTypeFor, labelTypesFor, labelTypesOf } from '../label/registry.ts';
import { rowAsText } from '../label/row-text.ts';
import { LABEL_TARGETS, labelTextHeight, type LabelTarget, type LabelType } from '../label/types.ts';
import { labelTypeUsage } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const TARGET = S.enumOf(LABEL_TARGETS, 'druh prvku: furniture = nábytek');
const GROUP = 'Popisky';
const r1 = (v: number) => Math.round(v * 10) / 10;

function typeInfo(m: Model, t: LabelType) {
  const use = labelTypeUsage(m, t.id);
  return {
    id: t.id,
    name: t.name,
    target: t.target,
    isDefault: defaultLabelType(m.display, t.target).id === t.id,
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
    usage: { labels: use.labelIds.length, drawings: use.places },
  };
}

export const labelTypeList = defineQuery<{ target?: LabelTarget }, unknown>({
  name: 'labelType.list',
  label: 'Typy popisek',
  description:
    'Typy popisek prvků v projektu: id, název, isDefault (výchozí pro druh), řádky (text s poli v závorkách, ' +
    'umístění), tvar, velikost a písmo v mm na papíře, pero, odkazová čára a usage (kolik popisek typ používá a na ' +
    'kterých výkresech). Změna labelType.update, výběr typu label.setType.',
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
    'Pole, která jde dát do řádku popisky (stejná jako ve výpisu nábytku): klíč, název, jednotka, skupina a podle ' +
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

export const labelList = defineQuery<{ storeyId?: Id; sectionId?: Id; elementId?: Id }, unknown>({
  name: 'label.list',
  label: 'Popisky prvků',
  description:
    'Popisky navázané na prvky (volitelně jen půdorys storeyId, řez / pohled sectionId nebo prvek elementId): id, ' +
    'elementId, typ (from: own = vlastní, default = výchozí projektu), řádky textu, střed at, outside = celá popiska ' +
    'je mimo prvek, leader = kreslí se odkazová čára, leaderChoice = volba u popisky (auto / off / null = podle typu).',
  group: GROUP,
  params: S.object({ storeyId: S.id, sectionId: S.id, elementId: S.id }, []),
  run(m, p) {
    const owner: DraftOwner | null = p.storeyId
      ? { kind: 'storey', storeyId: p.storeyId }
      : p.sectionId
        ? { kind: 'section', sectionId: p.sectionId }
        : null;
    return linked(m, owner).flatMap((d) => {
      const s = liveDraft(m, d).shape;
      if (!isTagShape(s) || (p.elementId && s.link?.elementId !== p.elementId)) return [];
      const l = furnitureTagLayout(s, ownerScale(m, d.owner));
      const { type, from } = labelTypeFor(m.display, 'furniture', s.link?.typeId);
      return {
        id: d.id,
        owner: d.owner,
        elementId: s.link?.elementId,
        typeId: type.id,
        typeName: type.name,
        from,
        rows: tagContent(s).lines.map((x) => x.text),
        at: { x: r1(s.elbow.x), y: r1(s.elbow.y) },
        outside: l.outside,
        leader: !!l.leader,
        leaderChoice: s.leader === undefined ? null : s.leader ? 'auto' : 'off',
        locked: d.locked,
      };
    });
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
