// Okolí podhledu pro AI (podhledy P11): místnost, stěny s okny a dveřmi, nábytek pod podhledem a hotový podhled ve
// tvaru, který bere ceiling.compose. AI z toho čte míry a nic si nedomýšlí.
import { isTable } from '../cabinet/table.ts';
import { cabinetFootprint } from '../cabinet/pick.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemOutline } from '../item/frame.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Room } from '../room/types.ts';
import type { Wall } from '../wall/types.ts';
import { ceilingIssues } from './check.ts';
import { ceilingDesign, levelEdge } from './describe.ts';
import { edgeRows, facingOf, openingsAt } from './edge-rows.ts';
import { levelBoxCenter as center, boxOf, type LevelBox } from './level-box.ts';
import { tablesIn } from './level-snap.ts';
import { insidePolys } from './segments.ts';
import { roomFloorLevel, roomPolys, roomStructureLevel, type CeilingSolved } from './solve.ts';
import type { CeilingLevel } from './types.ts';
import { wallSides, type CeilingWallSide } from './walls.ts';

const r = Math.round;
const at = (p: Vec2) => ({ x: r(p.x), y: r(p.y) });
const boxRow = (b: LevelBox) => ({ center: at(center(b)), width: r(b.x1 - b.x0), depth: r(b.y1 - b.y0) });

/** Kolik kusů nábytku se vypíše; stoly a sestavy jsou první. */
const FURNITURE_LIMIT = 40;

function openingsOn(m: Model, w: CeilingWallSide, floor: number) {
  const wall = m.elements[w.wallId] as Wall;
  return openingsAt(m, w).flatMap(({ o, at: middle }) => {
    if (o.kind !== 'through') return [];
    const kind = o.fill ? (m.windowTypes[o.fill.typeId]?.kind ?? 'opening') : 'opening';
    const { top } = openingLevels(m, o, wall);
    return [{ kind, center: at(middle), width: r(o.width), head: r(top - floor) }];
  });
}

const wallRow = (m: Model, w: CeilingWallSide, floor: number) => ({
  ...{ wallId: w.wallId, side: w.side, facing: facingOf(w), from: at(w.a), to: at(w.b) },
  length: r(Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)),
  openings: openingsOn(m, w, floor),
});

interface Thing {
  readonly id: Id;
  readonly kind: 'table' | 'assembly' | 'cabinet' | 'item';
  readonly name: string;
  readonly box: LevelBox;
  /** Nejvyšší bod nad podlahou (mm). */
  readonly top?: number;
}

/** Skříně: sestava (kuchyňská linka) je jeden kus, samostatné skříně zvlášť. */
function cabinetThings(m: Model, storeyId: Id): Thing[] {
  const own = Object.values(m.cabinets).filter((c) => c.storeyId === storeyId);
  const top = (ids: readonly Id[]) => ({
    top: Math.max(
      ...own.filter((c) => ids.includes(c.id)).map((c) => c.elevation + cabinetBox(c).z + cabinetBox(c).dz),
    ),
  });
  const box = (ids: readonly Id[]) =>
    boxOf(own.filter((c) => ids.includes(c.id)).flatMap((c) => cabinetFootprint(m, c)));
  const sets = Object.values(m.furnitureAssemblies).filter((a) => a.storeyId === storeyId);
  const used = new Set(sets.flatMap((a) => a.memberIds));
  return [
    ...sets.map((a) => ({ id: a.id, kind: 'assembly' as const, name: a.name, ids: a.memberIds })),
    ...own
      .filter((c) => !used.has(c.id) && !isTable(c))
      .map((c) => ({ id: c.id, kind: 'cabinet' as const, name: c.name, ids: [c.id] })),
  ].map(({ ids, ...t }) => ({ ...t, box: box(ids), ...top(ids) }));
}

function furniture(m: Model, storeyId: Id, plan: readonly PlanePolygon[]) {
  const tables = tablesIn(m, storeyId, plan);
  const isTableId = new Set(tables.map((t) => t.id));
  const nameOf = (id: Id) => m.cabinets[id]?.name ?? m.itemTypes[m.items[id]?.typeId ?? '']?.name ?? '';
  const items = Object.values(m.items)
    .filter((i) => i.storeyId === storeyId && !isTableId.has(i.id))
    .map((i) => ({ i, pts: itemOutline(m, i) }))
    .filter(({ pts }) => pts.length)
    .map(({ i, pts }): Thing => ({ id: i.id, kind: 'item', name: nameOf(i.id), box: boxOf(pts) }));
  const things: Thing[] = [
    ...tables.map((t): Thing => ({ id: t.id, kind: 'table', name: nameOf(t.id), box: t.box })),
    ...cabinetThings(m, storeyId),
    ...items,
  ];
  return things
    .filter((t) => insidePolys(center(t.box), plan))
    .slice(0, FURNITURE_LIMIT)
    .map(({ box, top, ...t }) => ({ ...t, ...boxRow(box), ...(top !== undefined && { top: r(top) }) }));
}

const heightOf = ({ height: h }: CeilingLevel) =>
  h.from === 'slab' ? { drop: h.value } : { clearHeight: h.value };

function shapeOf({ shape }: CeilingLevel) {
  if (shape.kind === 'band') return { width: shape.width };
  const { points, bulges, radius } = shape;
  return { points, ...(bulges && { bulges }), ...(radius && { radius }) };
}

/** Úrovně hotového podhledu jako parametr levels příkazu ceiling.compose. */
function composeLevels(m: Model, s: CeilingSolved) {
  const rows = edgeRows(m, s);
  return (s.ceiling.levels ?? []).map((l) => {
    const type = levelEdge(rows, l.id);
    return {
      ...{ kind: l.kind, name: l.name, ...shapeOf(l), ...heightOf(l) },
      ...(l.typeId && { typeId: l.typeId }),
      ...(type && { edge: m.ceilingEdgeTypes[type.id] ? type.id : type.kind }),
    };
  });
}

/** Okolí místnosti `room`, nebo podhledu `s` (i mimo místnost). */
export function ceilingContext(m: Model, room: Room | null, s: CeilingSolved | null) {
  const floor = room ? roomFloorLevel(m, room) : (s?.floor ?? 0);
  const top = room ? roomStructureLevel(m, room) : (s?.structure ?? 0);
  const plan = room ? roomPolys(m, room) : (s?.plan ?? []);
  const storeyId = room?.storeyId ?? s?.ceiling.storeyId ?? '';
  return {
    storeyId,
    room: room && { id: room.id, number: room.number, name: room.name },
    outline: plan.map((p) => p.outer.map(at)),
    holes: plan.flatMap((p) => p.holes.map((h) => h.map(at))),
    ...(plan.length && { box: boxRow(boxOf(plan.flatMap((p) => p.outer))) }),
    structureHeight: r(top - floor),
    walls: wallSides(m, room).map((w) => wallRow(m, w, floor)),
    furniture: furniture(m, storeyId, plan),
    ceiling: s && {
      ...{ ceilingId: s.ceiling.id, typeId: s.type.id, clearHeight: r(s.bottom - s.floor) },
      levels: composeLevels(m, s),
      design: ceilingDesign(m, s),
      issues: ceilingIssues(m, s).map((i) => `${i.title}: ${i.message}`),
    },
  };
}
