// Dotaz na 2D kresbu (základ 22) pro AI: položky s vlastníkem, tvarem, úchyty a mírami.
import { S } from '../commands/schema.ts';
import { hatchArea, shapeLength } from '../drafting/path.ts';
import { shapeVertices } from '../drafting/transform.ts';
import { measurePoints, measureShape } from '../drafting/ops/measure.ts';
import type { Vec2 } from '../geometry/index.ts';
import { DRAFT_KIND_NAMES, type DraftItem } from '../drafting/types.ts';
import { dimText, dimValue } from '../drafting/dim2d.ts';
import { liveDimPoints } from '../drafting/dim2d-live.ts';
import type { Model } from '../model/types.ts';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import { ownerScale } from '../label/owner-scale.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Kóta 2D (ED4): živá hodnota (mm, u úhlu °), text a zda je navázaná. */
function dimInfo(m: Model, d: DraftItem) {
  const s = d.shape;
  if (s.kind !== 'dim') return {};
  const value = Math.round(dimValue(s.dim, liveDimPoints(m, d, s)) * 100) / 100;
  return { value, text: dimText(s.dim, value, s.text), linked: !!s.refs?.length };
}

/** Popiska nábytku: typ, řádky a stav odkazové čáry; živý obrys kusu se v tvaru nevrací. */
function tagInfo(d: DraftItem, scale: number) {
  if (!isTagShape(d.shape)) return {};
  const { tag: _live, ...shape } = d.shape;
  const { type, lines } = tagContent(d.shape);
  // Obrys popisky je na papíře: rozhoduje měřítko pohledu, ve kterém kresba leží.
  const l = furnitureTagLayout(d.shape, scale);
  const rows = lines.map((x) => x.text);
  return { shape, tag: { typeId: type.id, rows, outside: l.outside, leader: !!l.leader } };
}

export const draftList = defineQuery<{ storeyId?: Id; sectionId?: Id }, unknown>({
  name: 'draft.list',
  label: '2D kresba',
  description:
    'Položky 2D kresby (volitelně jen storeyId = půdorys podlaží, nebo sectionId = řez): id, kind (line, ' +
    'polyline, arc, circle, hatch), name, owner, shape (souřadnice v mm), vertices (úchyty pro ' +
    'draft.setVertex), length (délka / obvod), area (u šrafy bez ostrůvků, m²), pen, lineType, color, ' +
    'annotationLayerId, locked; kóta 2D (kind dim) navíc value (mm / °), text a linked (navázaná). Popiska nábytku (shape.link) má text živě z údajů kusu, ' +
    'elbow = střed popisky, tip = střed kusu; tag = { typeId typu popisky, rows = řádky, outside = celá popiska je mimo kus, ' +
    'leader = kreslí se odkazová čára }.',
  group: 'Kresba 2D',
  params: S.object({ storeyId: S.id, sectionId: S.id }, []),
  run: (m, p) =>
    Object.values(m.drafts)
      .filter((d) =>
        p.storeyId
          ? d.owner.kind === 'storey' && d.owner.storeyId === p.storeyId
          : p.sectionId
            ? d.owner.kind === 'section' && d.owner.sectionId === p.sectionId
            : true,
      )
      // Popiska nábytku vrací živý text z kusu (I1c).
      .map((x) => liveDraft(m, x))
      .map((d) => ({
        ...d,
        kind: d.shape.kind,
        name: DRAFT_KIND_NAMES[d.shape.kind],
        vertices: shapeVertices(d.shape).map((q) => ({ x: r1(q.x), y: r1(q.y) })),
        length: r1(shapeLength(d.shape)),
        ...(d.shape.kind === 'hatch' && { area: Math.round(hatchArea(d.shape) / 1e4) / 100 }),
        ...dimInfo(m, d),
        ...tagInfo(d, ownerScale(m, d.owner)),
      })),
});

export const draftMeasure = defineQuery<{ ids?: Id[]; points?: Vec2[] }, unknown>({
  name: 'draft.measure',
  label: 'Měřit 2D kresbu',
  description:
    'Měří bez změny modelu (AutoCAD DIST / AREA, Archicad Měřit): points = body (mm) → distance (součet ' +
    'úseků), dx, dy, angleDeg prvního úseku a od tří bodů area (mm²) a perimeter uzavřeného mnohoúhelníku; ' +
    'ids = položky 2D kresby → items (length, area u uzavřených; šrafa bez ostrůvků) a součty length, area.',
  group: 'Kresba 2D',
  params: S.object(
    { ids: { type: 'array', items: S.id }, points: { type: 'array', items: S.point, minItems: 2 } },
    [],
  ),
  run(m, p) {
    if (p.points) return measurePoints(p.points);
    const items = (p.ids ?? []).flatMap((id) => {
      const d = m.drafts[id];
      return d ? [{ id, kind: d.shape.kind, ...measureShape(d.shape) }] : [];
    });
    return {
      items,
      length: r1(items.reduce((s, i) => s + i.length, 0)),
      area: items.reduce((s, i) => s + (i.area ?? 0), 0),
    };
  },
});
