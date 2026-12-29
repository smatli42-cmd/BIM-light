// Štítky zařizovacích předmětů v půdorysu (docs/navrh-zarizovaci-predmety, maketa Hotový půdorys; Z6): rámeček
// s označením před předmětem, u sprchy a vany na její volné ploše. Je to běžná popiska (label/) navázaná na předmět, jde
// s ním a jde posunout.
import type { DraftItem, LabelLink } from '../drafting/types.ts';
import { roomAt, pieceFootprint } from '../furniture/facts.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemOutline, itemShape, itemToPlan } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import { composeLines } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { defaultLabelType } from '../label/registry.ts';
import { paperShape } from '../label/shape.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { stampBox } from '../room/stamp-box.ts';
import type { Room } from '../room/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { polygonsOverlap } from '../slab-opening/geometry.ts';
import { doorZones } from './doors.ts';
import { hasFloorArea } from './kind.ts';
import { isListed } from './listed.ts';

export const isFixtureLink = (l: Pick<LabelLink, 'spot'> | undefined): boolean => l?.spot === 'fixture';

const linkOf = (d: DraftItem) => (d.shape.kind === 'label' ? d.shape.link : undefined);

/** Předměty místnosti v pořadí vložení. */
export function roomFixtures(m: Model, room: Room): Item[] {
  const geo = allRoomGeometry(m, room.storeyId);
  return Object.values(m.items ?? {}).filter((it) => {
    if (it.storeyId !== room.storeyId || it.variant.kind !== 'main' || !isListed(m, it)) return false;
    const at = pieceFootprint(m, it.id)?.center;
    return !!at && roomAt(m, geo, at) === room.id;
  });
}

/** Štítky předmětů místnosti na půdorysu podlaží. */
export function fixtureTags(m: Model, room: Room): DraftItem[] {
  const ids = new Set(roomFixtures(m, room).map((it) => it.id));
  return Object.values(m.drafts).filter((d) => {
    const link = linkOf(d);
    return d.owner.kind === 'storey' && isFixtureLink(link) && ids.has(link?.elementId ?? '');
  });
}

/** Štítky smazaných předmětů zaniknou s nimi. */
export function followFixtureTags(before: Model, m: Model): Model {
  if (before.items === m.items) return m;
  const gone = Object.values(m.drafts).filter((d) => {
    const link = linkOf(d);
    return isFixtureLink(link) && !m.items[link?.elementId ?? ''];
  });
  return gone.length
    ? {
        ...m,
        drafts: omitIds(
          m.drafts,
          gone.map((d) => d.id),
        ),
      }
    : m;
}

/** none = žádný štítek, some = některým předmětům chybí, all = mají ho všechny. */
export function fixtureTagState(m: Model, room: Room): 'none' | 'some' | 'all' {
  const tags = new Set(fixtureTags(m, room).map((d) => linkOf(d)?.elementId));
  if (!tags.size) return 'none';
  return tags.size >= roomFixtures(m, room).length ? 'all' : 'some';
}

interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}
const boxAt = (c: Vec2, half: Vec2): Box => ({
  min: { x: c.x - half.x, y: c.y - half.y },
  max: { x: c.x + half.x, y: c.y + half.y },
});
const cornersOf = (b: Box): Vec2[] => [b.min, { x: b.max.x, y: b.min.y }, b.max, { x: b.min.x, y: b.max.y }];
const meets = (a: Box, b: Box) =>
  a.min.x < b.max.x && b.min.x < a.max.x && a.min.y < b.max.y && b.min.y < a.max.y;
const boxOf = (pts: readonly Vec2[]): Box => ({
  min: { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) },
  max: { x: Math.max(...pts.map((p) => p.x)), y: Math.max(...pts.map((p) => p.y)) },
});

/** Půl šířky a výšky štítku předmětu (mm modelu). */
function halfSize(m: Model, id: Id, scale: number): Vec2 {
  const type = defaultLabelType(m.display, 'fixture');
  const pts = paperShape(type, composeLines(type, labelValues(m, 'fixture', id) ?? {})).areas.flat();
  const reach = (v: readonly number[]) => Math.max(1, ...v.map(Math.abs)) * scale;
  return { x: reach(pts.map((p) => p.x)), y: reach(pts.map((p) => p.y)) };
}

/** Mezera mezi předmětem a štítkem (mm na papíře). */
const GAP = 1.2;
/** Štítek na ploše sprchy a vany: stranou od baterie a žlabu (podíl šířky a hloubky, maketa). */
const INSIDE = [
  { x: 0.7, y: 0.58 },
  { x: 0.3, y: 0.58 },
  { x: 0.5, y: 0.82 },
];

/** Místa štítku od nejlepšího: před předmětem na jeho ose, kousek stranou, pak po čtvrtinách řádku dál. */
function places(m: Model, it: Item, half: Vec2, scale: number): Vec2[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  const along = (e: Vec2) => Math.abs(e.x) * half.x + Math.abs(e.y) * half.y + GAP * scale;
  if (hasFloorArea(m, it)) {
    const [side, mid] = [along(f.ex), s.width / 2];
    const within = (x: number) => (side < mid ? Math.min(Math.max(x, side), s.width - side) : mid);
    return INSIDE.map((q) => itemToPlan(f, within(s.width * q.x), s.depth * q.y));
  }
  const at = (dx: number, row: number) =>
    itemToPlan(f, s.width / 2 + dx, s.depth + along(f.ey) * (1 + 2 * row));
  const side = s.width / 4;
  return [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].flatMap((row) => [
    at(0, row),
    at(side, row),
    at(-side, row),
  ]);
}

/** Kresba, kterou štítek nesmí krýt: ostatní předměty (přes vanu a sprchu smí) křídla dveří a razítko místnosti. */
function obstacles(m: Model, it: Item, room: Room) {
  const items = roomFixtures(m, room)
    .filter((x) => x.id !== it.id && !hasFloorArea(m, x))
    .map((x) => itemOutline(m, x))
    .filter((o) => o.length > 2)
    .map(boxOf);
  const view = Object.values(m.views).find((v) => v.storeyId === room.storeyId);
  const s = view && stampBox(m, view, room, allRoomGeometry(m, room.storeyId).get(room.id));
  const swings = doorZones(m, room.storeyId).flatMap((d) => d.swings);
  return { items, swings, stamp: s ? boxAt(s.at, { x: s.halfW, y: s.halfH }) : null };
}

/** Střed nového štítku: první místo v místnosti, kde nic nekryje; razítku a dveřím uhne, jen když je kam. */
export function tagPoint(m: Model, it: Item, room: Room, taken: readonly Vec2[], scale: number): Vec2 | null {
  const half = halfSize(m, it.id, scale);
  const all = places(m, it, half, scale);
  const outline = allRoomGeometry(m, room.storeyId).get(room.id)?.outline ?? [];
  const { items, swings, stamp } = obstacles(m, it, room);
  const inside = hasFloorArea(m, it);
  const free = (c: Vec2) => {
    const b = boxAt(c, half);
    return (
      cornersOf(b).every((p) => pointInPolygon(p, outline)) &&
      !taken.some((t) => meets(b, boxAt(t, half))) &&
      (inside || !items.some((o) => meets(b, o)))
    );
  };
  const wide = { x: half.x + (GAP * scale) / 2, y: half.y + (GAP * scale) / 2 };
  const readable = (c: Vec2) => free(c) && !(stamp && meets(boxAt(c, half), stamp));
  const clear = (c: Vec2) =>
    readable(c) && !swings.some((s) => polygonsOverlap(cornersOf(boxAt(c, wide)), s));
  return all.find(clear) ?? all.find(readable) ?? all.find(free) ?? all[0] ?? null;
}
