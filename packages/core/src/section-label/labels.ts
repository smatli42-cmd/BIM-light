// Popisky oken, dveří a řezaných stěn v řezu a pohledu (docs/navrh-editor-popisek.md P5): které se kreslí, co v nich
// stojí a kde. Zapíná je položka stylu, typ popisky je stejný jako v půdorysu (popiska prvku je na všech výkresech
// stejná). Zakrytý prvek popisku nemá. Jedno místo pro kresbu, zásah myší, dotazy pro AI i počty v Editoru typů.
import type { Primitive } from '../drawing/primitives.ts';
import { add, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { composeLines } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { layoutLabel } from '../label/layout.ts';
import { labelTypeFor } from '../label/registry.ts';
import { spotTarget } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { SectionElements } from '../section/visible.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { WallTag } from '../tag/types.ts';
import { annotationState, subjectState } from '../view/effective.ts';
import { fillPlace } from '../window/place.ts';
import { boxOf, middle, type Box } from './box.ts';
import type { Sight } from './seen.ts';
import { freeSpot, labelBox, obstacles } from './place.ts';
import { openingStands, wallStandings, type Standing } from './stands.ts';
import { SECTION_SPOT_ITEM, type SectionLabel, type SectionSpot } from './types.ts';

/** Popiska, která ještě nemá místo. */
interface Pending extends Standing {
  readonly elementId: Id;
  readonly spot: SectionSpot;
  readonly typeId: Id | undefined;
  readonly leader: boolean | undefined;
  readonly locked: boolean;
  readonly offset: Vec2 | undefined;
}

/** Vstup z kresby řezu: viditelné prvky, rám výkresu, hotová kresba bez popisek a co z prvků je vidět. */
export interface LabelScene {
  readonly els: SectionElements;
  readonly frame: SectionFrame;
  readonly prims: readonly Primitive[];
  readonly sight: Sight;
}

const offsetOf = (s: Section, id: Id, spot: SectionSpot) => s.labelOffsets?.[id]?.[spot];

function openingLabels(m: Model, s: Section, c: LabelScene): Pending[] {
  const stand = openingStands(m, c.els, c.frame, s.scale, c.sight);
  return Object.values(m.openings).flatMap((o): Pending[] => {
    if (!c.sight.has(o.id)) return [];
    const p = fillPlace(m, o);
    if (!p) return [];
    const g = resolveGraphics(m.display, s, openingFacts(m, o));
    const spots = p.type.kind === 'door' ? (['door.tag', 'door.label'] as const) : (['window.tag'] as const);
    const on = spots.filter((spot) => g.item(SECTION_SPOT_ITEM[spot]));
    const at = on.length ? stand(o, p) : null;
    if (!at) return [];
    return on.map((spot) => ({
      ...at,
      elementId: o.id,
      spot,
      typeId: p.fill.labelTypes?.[spot],
      leader: p.fill.tagLeader,
      locked: false,
      offset: offsetOf(s, o.id, spot),
    }));
  });
}

/** Značky stěn v půdorysu podle stěny; vlastní typ a strana značky platí i v řezu. */
function tagsByWall(m: Model): Map<Id, WallTag> {
  const out = new Map<Id, WallTag>();
  for (const t of Object.values(m.wallTags)) {
    const have = out.get(t.wallId);
    if (!have || (!have.typeId && t.typeId)) out.set(t.wallId, t);
  }
  return out;
}

function wallLabels(m: Model, s: Section, c: LabelScene): Pending[] {
  if (s.kind !== 'section') return [];
  const tags = tagsByWall(m);
  return c.els.walls.flatMap((x): Pending[] => {
    if (!x.g.item(SECTION_SPOT_ITEM.wall)) return [];
    const tag = tags.get(x.wall.id);
    // Skupina anotací značky (skrytá, zamčená) platí i v řezu; stěna bez značky má jen vrstvu Popisky.
    const layer = tag
      ? annotationState(m.display, s, { kind: 'tag' }, tag.annotationLayerId)
      : subjectState(m.display, s, { kind: 'tag' });
    if (!layer.visible) return [];
    // Posun patří stěně: oblouk proťatý dvakrát má obě značky posunuté stejně, každou od svého místa.
    const offset = offsetOf(s, x.wall.id, 'wall');
    // Značka u líce čáru nemá, odtažená ji dostane sama.
    return wallStandings(c.els.model, s, x, c.frame, tag).map((at) => ({
      ...at,
      ...{ elementId: x.wall.id, spot: 'wall' as const, typeId: tag?.typeId },
      ...{ leader: offset && true, locked: layer.locked, offset },
    }));
  });
}

/** Popiska na místě: posunutá podle posunu, ostatní na první volné místo. */
function placed(m: Model, s: Section, x: Pending, taken: Box[]): SectionLabel | null {
  const values = labelValues(m, spotTarget(x.spot), x.elementId);
  if (!values) return null;
  const { type, from } = labelTypeFor(m.display, x.spot, x.typeId);
  const lines = composeLines(type, values);
  const anchor = middle(boxOf(x.outline));
  const piece = { outline: x.outline, center: anchor, toCenter: x.spot !== 'wall' };
  const put = (at: Vec2) => layoutLabel({ type, lines, at, piece, leader: x.leader }, s.scale);
  const at = x.offset ? add(anchor, x.offset) : freeSpot(x.stand, put, s.scale, taken);
  const layout = put(at);
  taken.push(labelBox(layout));
  const { elementId, spot, locked, leader } = x;
  return { elementId, spot, type, from, lines, at, anchor, moved: !!x.offset, locked, leader, layout, piece };
}

/** Popisky výkresu; kresba `prims` je bez nich. Posunuté mají přednost, ostatní se jim vyhnou. */
export function placeSectionLabels(m: Model, s: Section, c: LabelScene): SectionLabel[] {
  const all = [...openingLabels(m, s, c), ...wallLabels(m, s, c)];
  if (!all.length) return [];
  const taken = obstacles(c.prims, s.scale);
  const order = [...all.filter((x) => x.offset), ...all.filter((x) => !x.offset)];
  return order.flatMap((x) => placed(m, s, x, taken) ?? []);
}

/** Táž popiska na místě `at` (náhled tažení); ostatní popisky ani zbytek řezu se nepočítají. */
export function sectionLabelMovedTo(l: SectionLabel, at: Vec2, scale: number): SectionLabel {
  const leader = l.spot === 'wall' ? true : l.leader;
  const { type, lines, piece } = l;
  return { ...l, at, moved: true, layout: layoutLabel({ type, lines, at, piece, leader }, scale) };
}

/** Posun, který popisku nechá stát na `at`. */
export const labelOffsetAt = (l: Pick<SectionLabel, 'anchor'>, at: Vec2): Vec2 => sub(at, l.anchor);
