// Dotazy k popiskám prvků pro AI (docs/navrh-editor-popisek.md, kap. 6): typy s použitím, pole pro řádky, obrázek
// typu na zvoleném prvku. Přehled popisek je v label-list.ts.
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { FIELD_OP_NAMES } from '../label/condition.ts';
import { composeLines } from '../label/compose.ts';
import { labelFieldGroups, labelValues } from '../label/fields.ts';
import { layoutLabel } from '../label/layout.ts';
import { defaultSpotsOf, labelTypesFor, labelTypesOf } from '../label/registry.ts';
import { rowAsText } from '../label/row-text.ts';
import { LABEL_TARGETS, labelTextHeight, type LabelTarget, type LabelType } from '../label/types.ts';
import { labelTypeUsage } from '../label/usage.ts';
import type { Model } from '../model/types.ts';
import { labelList } from './label-list.ts';
import { GROUP, placeOf, r1, TARGET } from './label-shared.ts';
import { defineQuery } from './types.ts';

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
    'Typy popisek nábytku, oken, dveří, stěn a základů v projektu: id, název, isDefault (výchozí pro druh; u dveří defaultPlaces: ' +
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
    'Pole, která jde dát do řádku popisky (stejná jako ve výpisu nábytku, u oken, dveří, stěn a základů v jejich výkazu): klíč, název, jednotka, skupina a podle ' +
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
