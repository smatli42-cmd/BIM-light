// Kóty os zařizovacích předmětů v půdorysu (docs/navrh-zarizovaci-predmety.md kap. 9, Z3): u každé stěny s předměty
// řetěz roh – osy a kraje – roh od líce místnosti a za ním celková délka. Řady leží za stěnou, u stěny se sousední místností uvnitř.
import { cross, dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { isOutlineRef, type Dimension, type DimRef } from '../dimension/types.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, removeDimensions } from '../model/update.ts';
import { elevationPanels, type RoomElevationPanel } from '../room-elevation/panels.ts';
import { panelSpan, spanFixtures, spanMarks } from '../room-elevation/fixtures.ts';
import { viewsOnly } from '../room-elevation/front-panels.ts';
import type { Room } from '../room/types.ts';
import { findWall } from '../wall/queries.ts';
import { wallThicknesses } from '../wall/taper.ts';
import { roomAt } from '../furniture/facts.ts';
import { itemOutline } from '../item/frame.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { hasFloorArea, isBathroomItem } from './kind.ts';
import { onWall, wallPoint, type WallFixture, type WallSpan } from './wall-marks.ts';

export interface DimRow {
  /** Místo, kterým řada kót prochází. */
  readonly point: Vec2;
  readonly pairs: readonly (readonly [DimRef, DimRef])[];
}

export interface DimSpacing {
  /** Od stěny k řetězu a od něj k celkové délce (mm). */
  readonly distance: number;
  readonly spacing: number;
}
/** Odstupy na papíře (mm): kóty se čtou v každém měřítku půdorysu; nejmíň míry makety. */
const PAPER = { distance: 6, spacing: 7 };
const LEAST: DimSpacing = { distance: 180, spacing: 190 };
export const fixtureDimSpacing = (scale: number): DimSpacing => ({
  distance: Math.max(LEAST.distance, PAPER.distance * scale),
  spacing: Math.max(LEAST.spacing, PAPER.spacing * scale),
});

/** Stěna místnosti a co na ní stojí. */
export interface RoomWall {
  readonly panel: RoomElevationPanel;
  readonly span: WallSpan;
  readonly items: readonly WallFixture[];
}

/** Rovné stěny místnosti s předměty, v pořadí pohledů A, B, … */
export const fixtureWalls = (m: Model, room: Room): RoomWall[] =>
  roomWalls(m, room).filter((w) => w.items.length);

const roomWalls = (m: Model, room: Room): RoomWall[] =>
  viewsOnly(elevationPanels(m, room, null, 1)).flatMap((panel) => {
    const span = panelSpan(m, room, panel);
    return span ? [{ panel, span, items: spanFixtures(m, panel, span) }] : [];
  });

const ends = (w: WallSpan): readonly [Vec2, Vec2] => [wallPoint(w, 0, 0), wallPoint(w, w.length, 0)];

/** Líc stěny v rohu u konce `p`; null = roh není kolmý nebo tam stěna jen pokračuje. */
function cornerRef(all: readonly RoomWall[], own: RoomWall, p: Vec2): DimRef | null {
  const hit = all.find(
    (o) =>
      o !== own &&
      ends(o.span).some((q) => dist(p, q) < 1) &&
      Math.abs(cross(o.span.inward, own.span.inward)) > 0.9999,
  );
  const { wallId, side } = hit?.panel ?? {};
  return wallId && side ? { wallId, face: side } : null;
}

/** Tloušťka stěny panelu (mm); u čela stěny nula. */
function depthOf(m: Model, p: RoomElevationPanel): number {
  const w = p.side === 'ref' || p.side === 'opp' ? findWall(m, p.wallId ?? '') : undefined;
  const t = w && wallThicknesses(m, w);
  return t ? Math.max(t.start, t.end) : 0;
}

/** Místnost s umyvadlem, WC, sprchou nebo vanou; jinak (dřez, spotřebiče) je výkres jen předmětů. */
export const fixtureDrawingName = (m: Model, room: Room): string =>
  fixtureWalls(m, room).some((w) => w.items.some(({ it }) => isBathroomItem(m, it)))
    ? 'Výkres koupelny'
    : 'Výkres předmětů';

/** Kudy řada vede: `s` od líce do místnosti (záporné = za stěnou), `step` = směr k celkové délce. */
interface Lane {
  readonly s: number;
  readonly step: 1 | -1;
}

/**
 * Za stěnou, aby kóty nekryly předměty; je-li za ní jiná místnost, patřily by podle čtení k ní, proto vedou uvnitř před
 * předměty (volnou plochou sprchy a vany smějí).
 */
function laneOf(m: Model, w: RoomWall, rooms: ReturnType<typeof allRoomGeometry>, d: DimSpacing): Lane {
  const thick = depthOf(m, w.panel);
  if (!roomAt(m, rooms, wallPoint(w.span, w.span.length / 2, -thick - 50)))
    return { s: -thick - d.distance, step: -1 };
  const deep = w.items.map(({ it, marks }) =>
    marks.length && !hasFloorArea(m, it)
      ? Math.max(...itemOutline(m, it).map((p) => onWall(w.span, p).s))
      : 0,
  );
  return { s: Math.max(0, ...deep) + d.distance, step: 1 };
}

const twins = (a: WallSpan, b: WallSpan) =>
  Math.abs(a.length - b.length) < 1 && Math.abs(cross(a.inward, b.inward)) < 1e-4;

/** Řady kót místnosti; celková délka je v každém směru jen jednou (protilehlá stěna je stejně dlouhá), radši venku. */
export function fixtureDimPlan(m: Model, room: Room, d: DimSpacing = LEAST): DimRow[] {
  const all = roomWalls(m, room);
  const rooms = allRoomGeometry(m, room.storeyId);
  const rows = all.flatMap((w) => {
    const marks = spanMarks(m, w.panel, w.span, w.items);
    if (!marks.length) return [];
    const [a, b] = ends(w.span).map((p) => cornerRef(all, w, p));
    const refs = [...(a ? [a] : []), ...marks.map((k) => k.ref), ...(b ? [b] : [])];
    const pairs = refs.slice(1).map((r, i) => [refs[i] as DimRef, r] as const);
    return [{ span: w.span, pairs, lane: laneOf(m, w, rooms, d), whole: a && b ? ([a, b] as const) : null }];
  });
  const totals: WallSpan[] = [];
  for (const r of [...rows].sort((a, b) => a.lane.step - b.lane.step))
    if (r.whole && !totals.some((t) => twins(t, r.span))) totals.push(r.span);
  return rows.flatMap(({ span, pairs, lane, whole }) => {
    const at = (s: number) => wallPoint(span, span.length / 2, s);
    return [
      ...(pairs.length ? [{ point: at(lane.s), pairs }] : []),
      ...(whole && totals.includes(span)
        ? [{ point: at(lane.s + lane.step * d.spacing), pairs: [whole] }]
        : []),
    ];
  });
}

/**
 * Kóty místnosti, které vytvořil příkaz fixture.dimension. Kóta zkopírovaná bez místnosti původ nese dál, ale měří jiné
 * stěny a předměty: k místnosti nepatří a nesmí s jejími zmizet.
 */
export function fixtureDims(m: Model, roomId: Id): Dimension[] {
  const room = m.rooms[roomId];
  const made = Object.values(m.dimensions).filter((d) => d.generatorId === roomId);
  if (!room || !made.length) return [];
  const own = new Set(
    roomWalls(m, room).flatMap(({ panel, items }) => [
      ...[panel.wallId, ...(panel.fronts ?? []).map((f) => f.wallId)],
      ...items.map((x) => x.it.id),
    ]),
  );
  const ofRoom = (r: DimRef) => own.has(isOutlineRef(r) ? r.ownerId : r.wallId);
  return made.filter((d) => d.kind === 'linear' && d.refs.some(ofRoom));
}

/** Smazaná místnost vezme své odemčené kóty os s sebou jako své výkresy; ostatním zůstane jen kresba bez původu. */
export function dropRoomDims(m: Model, roomIds: Iterable<Id>): Model {
  const ids = new Set(roomIds);
  const left = (d: Dimension) => !!d.generatorId && ids.has(d.generatorId);
  if (!Object.values(m.dimensions).some(left)) return m;
  const gone = [...ids].flatMap((id) => fixtureDims(m, id).flatMap((d) => (d.locked ? [] : [d.id])));
  const out = removeDimensions(m, gone);
  const kept = Object.values(out.dimensions).filter(left);
  return putDimensions(
    out,
    kept.map(({ generatorId: _g, ...d }) => d as Dimension),
  );
}

const refKey = (r: DimRef): string => (isOutlineRef(r) ? `${r.ownerId}/${r.edge}` : `${r.wallId}:${r.face}`);
const pairKey = (a: DimRef, b: DimRef): string => [refKey(a), refKey(b)].sort().join('|');

/** Jsou předměty okótované kótami `have`? `some` = nějaké jsou, ale předmět přibyl, zmizel nebo přešel na jinou stěnu. */
export function fixtureDimState(
  m: Model,
  room: Room,
  have: readonly Dimension[] = fixtureDims(m, room.id),
): 'none' | 'some' | 'all' {
  if (!have.length) return 'none';
  const seen = new Set(have.flatMap((d) => (d.kind === 'linear' ? [pairKey(...d.refs)] : [])));
  const want = fixtureDimPlan(m, room).flatMap((r) => r.pairs.map(([a, b]) => pairKey(a, b)));
  return want.every((k) => seen.has(k)) ? 'all' : 'some';
}
