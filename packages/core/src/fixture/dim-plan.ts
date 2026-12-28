// Kóty os zařizovacích předmětů v půdorysu (docs/navrh-zarizovaci-predmety.md kap. 9, Z3): u každé stěny s předměty
// řetěz roh – osy a kraje – roh od líce místnosti a za ním celková délka. Řady leží za stěnou, aby nekryly předměty.
import { cross, dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { isOutlineRef, type Dimension, type DimRef } from '../dimension/types.ts';
import type { Model } from '../model/types.ts';
import { elevationPanels, type RoomElevationPanel } from '../room-elevation/panels.ts';
import { panelSpan } from '../room-elevation/fixtures.ts';
import type { Room } from '../room/types.ts';
import { findWall } from '../wall/queries.ts';
import { wallThicknesses } from '../wall/taper.ts';
import { wallFixtures, wallMarks, wallPoint, type WallFixture, type WallSpan } from './wall-marks.ts';

export interface DimRow {
  /** Místo, kterým řada kót prochází. */
  readonly point: Vec2;
  readonly pairs: readonly (readonly [DimRef, DimRef])[];
}

export interface DimSpacing {
  /** Od vnější strany stěny k řetězu a od něj k celkové délce (mm). */
  readonly distance: number;
  readonly spacing: number;
}
export const FIXTURE_DIM_SPACING: DimSpacing = { distance: 180, spacing: 190 };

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
  elevationPanels(m, room, null, 1).flatMap((panel) => {
    const span = panelSpan(m, room, panel);
    return span ? [{ panel, span, items: wallFixtures(m, span) }] : [];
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

/** Řady kót místnosti. */
export function fixtureDimPlan(m: Model, room: Room, d: DimSpacing = FIXTURE_DIM_SPACING): DimRow[] {
  const all = roomWalls(m, room);
  return all.flatMap((w) => {
    const marks = wallMarks(w.items);
    if (!marks.length) return [];
    const [a, b] = ends(w.span).map((p) => cornerRef(all, w, p));
    const inner = marks.map((k): DimRef => ({ outline: 'item', ownerId: k.itemId, edge: k.edge }));
    const refs = [...(a ? [a] : []), ...inner, ...(b ? [b] : [])];
    const pairs = refs.slice(1).map((r, i) => [refs[i] as DimRef, r] as const);
    const off = depthOf(m, w.panel) + d.distance;
    const at = (s: number) => wallPoint(w.span, w.span.length / 2, -s);
    return [
      ...(pairs.length ? [{ point: at(off), pairs }] : []),
      ...(a && b ? [{ point: at(off + d.spacing), pairs: [[a, b] as const] }] : []),
    ];
  });
}

/** Kóty místnosti, které vytvořil příkaz fixture.dimension. */
export const fixtureDims = (m: Model, roomId: Id): Dimension[] =>
  Object.values(m.dimensions).filter((d) => d.generatorId === roomId);

const refKey = (r: DimRef): string => (isOutlineRef(r) ? `${r.ownerId}/${r.edge}` : `${r.wallId}:${r.face}`);
const pairKey = (a: DimRef, b: DimRef): string => [refKey(a), refKey(b)].sort().join('|');

/** Jsou předměty okótované? `some` = nějaké kóty jsou, ale předmět přibyl, zmizel nebo přešel na jinou stěnu. */
export function fixtureDimState(m: Model, room: Room): 'none' | 'some' | 'all' {
  const have = fixtureDims(m, room.id);
  if (!have.length) return 'none';
  const seen = new Set(have.flatMap((d) => (d.kind === 'linear' ? [pairKey(...d.refs)] : [])));
  const want = fixtureDimPlan(m, room).flatMap((r) => r.pairs.map(([a, b]) => pairKey(a, b)));
  return want.every((k) => seen.has(k)) ? 'all' : 'some';
}
