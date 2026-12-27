// Kam ostrůvek s LED patří: místnost a podhled nad bodem, výška, od které visí, a místo, aby nevlezl do stěny, pod nižší
// úroveň ani do jiného ostrůvku. Stejně počítá příkaz i náhled pod kurzorem.
import { intersectPolys, planePolygon, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { innerPoint } from '../site-plan/geometry.ts';
import { islandOf } from './island.ts';
import { boxOf, boxPoints, wallsAround, type LevelBox } from './level-box.ts';
import { center, moved, tablesIn } from './level-snap.ts';
import { insidePolys, ringsOf } from './segments.ts';
import { roomPolys, sharesSpace, solvedCeiling, solvedCeilings, type CeilingSolved } from './solve.ts';

/** Obdélník posunutý tak, aby nevlezl do stěny; větší než místnost zůstane, kde je. */
export function keptInside(plan: readonly PlanePolygon[], b: LevelBox): LevelBox {
  if (!plan.length) return b;
  const w = wallsAround(plan, b);
  const by = (lo: number, hi: number, min: number, max: number) =>
    hi - lo > max - min ? 0 : lo < min ? min - lo : hi > max ? max - hi : 0;
  return moved(b, { x: by(b.x0, b.x1, w.x0, w.x1), y: by(b.y0, b.y1, w.y0, w.y1) });
}

/** Místnost na podlaží, ve které bod leží. */
const roomAt = (m: Model, storeyId: Id, at: Vec2): Room | undefined =>
  Object.values(m.rooms).find((r) => r.storeyId === storeyId && insidePolys(at, roomPolys(m, r)));

/** Podhledy, které v místnosti opravdu jsou (bez bouraných a z jiné varianty). */
const present = (m: Model, storeyId: Id, room: Room | undefined): CeilingSolved[] =>
  solvedCeilings(m).filter(({ ceiling: c }) =>
    room
      ? sharesSpace(c, room)
      : c.storeyId === storeyId && c.status !== 'demolished' && c.variant.kind === 'main',
  );

export interface IslandHost {
  /** Podhled nad bodem, do kterého se ostrůvek zavěsí; null = holý strop. */
  readonly solved: CeilingSolved | null;
  /** Kde ostrůvek smí být: půdorys podhledu, jinak místnosti; prázdný = mimo místnost. */
  readonly plan: readonly PlanePolygon[];
  readonly around: readonly CeilingSolved[];
}

export function islandHost(m: Model, storeyId: Id, at: Vec2, known?: Room): IslandHost {
  const room = known ?? roomAt(m, storeyId, at);
  const around = present(m, storeyId, room);
  const solved = around.filter((s) => insidePolys(at, s.plan)).sort((a, b) => a.bottom - b.bottom)[0] ?? null;
  return { solved, plan: solved?.plan ?? (room ? roomPolys(m, room) : []), around };
}

const overlap = (a: LevelBox, b: LevelBox): boolean =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1;

/** Zasahuje obdélník do ostrůvku, který tu už je? */
export const meetsIsland = (m: Model, around: readonly CeilingSolved[], b: LevelBox): boolean =>
  around.some((s) =>
    s.levels.some((l) => {
      const other = islandOf(m, s, l.id);
      return !!other && overlap(other.box, b);
    }),
  );

/** Líc, od kterého se měří mezera: nejnižší z úrovní nad ostrůvkem a těsně kolem něj (`but` = sám ostrůvek). */
export function hangsFrom(m: Model, s: CeilingSolved, b: LevelBox, but?: Id): number {
  const { ceiling: c } = s;
  const rest = but && { ...c, levels: (c.levels ?? []).filter((l) => l.id !== but) };
  const bare = rest ? solvedCeiling({ ...m, ceilings: { ...m.ceilings, [c.id]: rest } }, c.id) : s;
  const near = planePolygon(boxPoints({ x0: b.x0 - 1, y0: b.y0 - 1, x1: b.x1 + 1, y1: b.y1 + 1 }));
  const over = (bare ?? s).levels.filter((l) => polygonsArea(intersectPolys(l.plan, near)) > 100);
  return over.length ? Math.min(...over.map((l) => l.bottom)) : s.bottom;
}

/** Střed ostrůvku bez zadaného místa: nad stolem, bez stolu uprostřed; v místnosti do L tam, kde je nejvíc místa. */
export function islandCenter(m: Model, room: Room, plan: readonly PlanePolygon[]): Vec2 {
  const table = tablesIn(m, room.storeyId, plan)[0];
  const middle = center(table?.box ?? boxOf(plan.flatMap((q) => q.outer)));
  return insidePolys(middle, plan) ? middle : (innerPoint(ringsOf(plan)) ?? middle);
}
