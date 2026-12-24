// Dělení povrchů místnosti po otočení a zrcadlení i s místností (RD-103): čáry a díly jdou se stěnou, podlahou
// a stropem na své místo. Běží až po zobrazení všech prvků – úseky líců a rozměry podlahy se čtou z modelu.
import { roomRuns } from '../covering/pick.ts';
import type { FaceRun } from '../covering/faces.ts';
import { divisionAt } from '../division/data.ts';
import { flatExtent, isFlatKey } from '../division/flat.ts';
import { partRun } from '../division/layout.ts';
import { parseFaceKey } from '../division/room.ts';
import { mirrorFaceDivision, turnFlatDivision } from '../division/turn.ts';
import type { SurfaceDivision } from '../division/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putRooms } from '../model/update.ts';
import type { Room } from '../room/types.ts';
import { mapPt, type Similarity } from './similar.ts';

/** Místnost před shodností a po ní; `wallOf` = stěna po shodnosti → stěna před ní (null = nešla s místností). */
export interface TurnedRoom {
  readonly from: Id;
  readonly to: Id;
  readonly wallOf: (id: Id) => Id | null;
}

const runsOf = (m: Model, r: Room, wallId: Id, side: string): FaceRun[] =>
  roomRuns(m, r).filter((x) => x.wallId === wallId && x.side === side);

/** Úsek líce před shodností → úsek po ní (pořadí úseků se obchází od jiného rohu nebo pozpátku). */
function runMap(was: readonly FaceRun[], now: readonly FaceRun[], t: Similarity): (run: number) => number {
  if (was.length < 2 || was.length !== now.length) return (run) => run;
  const mid = (r: FaceRun): Vec2 => r.at(r.length / 2).point;
  const to = was.map((r) => {
    const p = mapPt(t, mid(r));
    const d = now.map((n) => dist(p, mid(n)));
    return d.indexOf(Math.min(...d));
  });
  return (run) => to[run] ?? run;
}

function withRuns(div: SurfaceDivision, map: (run: number) => number): SurfaceDivision {
  const put = <T extends { run?: number }>(x: T): T => {
    const { run: _r, ...rest } = x;
    const run = map(partRun(x));
    return (run ? { ...rest, run } : rest) as T;
  };
  return { dividers: div.dividers.map(put), parts: div.parts.map(put) };
}

function turnedRoom(before: Model, after: Model, t: Similarity, x: TurnedRoom): Room | null {
  const [old, room] = [before.rooms[x.from], after.rooms[x.to]];
  if (!old || !room?.coverings?.divisions) return null;
  const turn = (key: string, raw: SurfaceDivision): SurfaceDivision => {
    const div = divisionAt(room, key);
    // Poškozený záznam zůstane, jak je (hlásí ho celistvost).
    if (div.dividers.length !== raw?.dividers?.length || div.parts.length !== raw?.parts?.length) return raw;
    if (isFlatKey(key)) {
      const [was, now] = [flatExtent(before, old, key), flatExtent(after, room, key)];
      // Strop se kreslí zespodu: v = −y.
      const k = key === 'floor' ? 1 : -1;
      const map = (p: Vec2) => {
        const q = mapPt(t, { x: p.x, y: k * p.y });
        return { x: q.x, y: k * q.y };
      };
      return was && now ? turnFlatDivision(div, map, was, now) : div;
    }
    const f = parseFaceKey(key);
    const from = f && x.wallOf(f.wallId);
    if (!f || !from) return div;
    const runs = runMap(runsOf(before, old, from, f.side), runsOf(after, room, f.wallId, f.side), t);
    const placed = withRuns(div, runs);
    return t.mirrored ? mirrorFaceDivision(placed) : placed;
  };
  const entries = Object.entries(room.coverings.divisions).map(([k, d]) => [k, turn(k, d)] as const);
  return { ...room, coverings: { ...room.coverings, divisions: Object.fromEntries(entries) } };
}

/** Model s dělením ploch zobrazených místností na jejich místě. */
export function turnDivisions(
  before: Model,
  after: Model,
  t: Similarity,
  rooms: readonly TurnedRoom[],
): Model {
  const next = rooms.flatMap((x) => turnedRoom(before, after, t, x) ?? []);
  return next.length ? putRooms(after, next) : after;
}
