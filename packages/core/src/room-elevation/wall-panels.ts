// Panely stěn výkresu obkladu: úseky líců v pořadí A, B, … s plochami, spárořezem a otvory; líc předstěny jde do panelu
// stěny za ní (front-panels.ts).
import { faceLevel } from '../covering/face-level.ts';
import type { FaceRun } from '../covering/faces.ts';
import { seenShape } from '../covering/front-faces.ts';
import { wallFaceRuns } from '../covering/room-runs.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import type { SurfaceTiling } from '../covering/tiles.ts';
import { faceOpenings } from '../covering/wall-surfaces.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import { roomInfo } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { FRONT_FACE, isWallFront } from '../wall-front/place.ts';
import type { Wall } from '../wall/types.ts';
import { withFronts, type FrontPart } from './front-panels.ts';
import { panelJambs } from './panel-jambs.ts';
import type { RoomElevationPanel } from './panels.ts';

export interface WallRun {
  readonly run: FaceRun;
  readonly index: number;
  readonly wall: Wall;
}

/** Úseky líců v pořadí jako plochy povrchů (obrys, pak ostrovy), s pořadím úseku téže stěny a strany. */
function wallRuns(model: Model, room: Room): WallRun[] {
  const g = roomInfo(model, room);
  if (g.state !== 'ok' || !g.outline.length) return [];
  const walls = boundingWalls(model, room.storeyId, room.status, room.variant);
  const byId = new Map(walls.map((w) => [w.id, w]));
  const count = new Map<string, number>();
  return wallFaceRuns(model, room, g, walls).flatMap((run) => {
    const wall = byId.get(run.wallId);
    if (!wall) return [];
    const key = `${run.wallId}:${run.side}`;
    const index = count.get(key) ?? 0;
    count.set(key, index + 1);
    return [{ run, index, wall }];
  });
}

/** Kam se díváme na úsek (vodorovně): u otočené o +90° (u zleva doprava, normála k divákovi). */
function lookOf(r: FaceRun): Vec2 {
  const d = r.at(r.length / 2).dir;
  return { x: -d.y, y: d.x };
}

const neg = (v: Vec2): Vec2 => ({ x: -v.x, y: -v.y });

/** Úhel pohledu po směru hodin od +Y (0 … 2π). */
const azimuth = (look: Vec2) => {
  const a = Math.atan2(look.x, look.y);
  return a < 0 ? a + 2 * Math.PI : a;
};

/**
 * Pořadí stěn: obrys je proti směru hodin (místnost vlevo) a u roste proti němu, takže stěna vpravo je
 * předchozí úsek obrysu – pořadí se obrátí. Začne se stěnou s nejmenším azimutem pohledu (k +Y).
 */
export function orderRuns(runs: readonly WallRun[]): WallRun[] {
  const rev = [...runs].reverse();
  if (!rev.length) return rev;
  let best = 0;
  rev.forEach((r, i) => {
    const a = azimuth(lookOf(r.run));
    const b = azimuth(lookOf((rev[best] as WallRun).run));
    if (a < b - 1e-6 || (Math.abs(a - b) <= 1e-6 && r.run.length > (rev[best] as WallRun).run.length))
      best = i;
  });
  return [...rev.slice(best), ...rev.slice(0, best)];
}

/** Označení A, B, … Z, AA… */
export const markOf = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : markOf(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26));

interface PanelCtx {
  readonly model: Model;
  readonly room: Room;
  readonly tilings: readonly SurfaceTiling[];
  readonly surfaces: readonly CoveringSurface[];
  readonly level: ReturnType<typeof faceLevel>;
  readonly walls: readonly Wall[];
}

/** Panel úseku líce. */
function wallPanel(c: PanelCtx, { run, index, wall }: WallRun, mark: string, dx: number): RoomElevationPanel {
  const { model, room, tilings, level } = c;
  const { vb, vt, polygons, sloped } = seenShape(model, room, wall, run, level, c.walls);
  const own = (s: CoveringSurface) => s.wallId === run.wallId && s.side === run.side && s.run === index;
  // Obrys pohledu vede kolem celé stěny; předstěna u ní má vlastní, tenčí hrany.
  const near = c.walls.filter((w) => w.front?.wallId === wall.id && w.front.face === run.side);
  const rest = c.walls.filter((w) => !near.includes(w));
  const whole = near.length ? seenShape(model, room, wall, run, level, rest) : null;
  const mine = c.surfaces.filter((s) => s.place === 'wall' && own(s));
  const ids = new Set(mine.map((s) => s.id));
  const j = panelJambs(
    c.surfaces.filter((s) => s.place === 'jamb' && own(s)),
    tilings,
  );
  return {
    key: `${run.wallId}:${run.side}/${index}`,
    mark,
    place: 'wall',
    wallId: run.wallId,
    side: run.side,
    box: { u0: 0, v0: vb, u1: run.length, v1: Math.max(vb, vt) },
    ...(sloped && { shape: polygons }),
    ...(whole && { outline: whole.polygons }),
    dx,
    dy: 0,
    flipV: false,
    surfaces: [...mine, ...j.shown],
    tilings: [...tilings.filter((t) => ids.has(t.surface.id)), ...j.shownTilings],
    openings: faceOpenings(model, room, wall, run, level.floorZ),
    planMark: { at: run.at(run.length / 2).point, inward: neg(lookOf(run)) },
    counted: { surfaces: j.hidden, tilings: j.hiddenTilings },
  };
}

/** Líce předstěn; boky se připočtou k prvnímu úseku líce. */
function frontParts(c: PanelCtx, runs: readonly WallRun[]): FrontPart[] {
  return runs.flatMap((r) => {
    if (!isWallFront(r.wall) || r.run.side !== FRONT_FACE) return [];
    const panel = wallPanel(c, r, '', 0);
    const { wallId, face } = r.wall.front;
    const sides = r.index
      ? []
      : c.surfaces.filter((s) => s.wallId === r.wall.id && s.place === 'wall' && s.side !== FRONT_FACE);
    const ids = new Set(sides.map((s) => s.id));
    const counted = {
      surfaces: [...(panel.counted?.surfaces ?? []), ...sides],
      tilings: [...(panel.counted?.tilings ?? []), ...c.tilings.filter((t) => ids.has(t.surface.id))],
    };
    return [{ panel: { ...panel, counted }, run: r.run, host: `${wallId}:${face}` }];
  });
}

export function wallPanels(model: Model, room: Room, tilings: readonly SurfaceTiling[], gap: number) {
  const floorZ = (model.storeys[room.storeyId]?.elevation ?? 0) + (room.floorOffset ?? 0);
  const c: PanelCtx = {
    ...{ model, room, tilings, surfaces: roomSurfaces(model, room), level: faceLevel(model, room, floorZ) },
    walls: boundingWalls(model, room.storeyId, room.status, room.variant),
  };
  const all = wallRuns(model, room);
  let x = 0;
  const views = orderRuns(all.filter((r) => !isWallFront(r.wall))).map((r, i) => {
    const panel = wallPanel(c, r, markOf(i), x);
    x += r.run.length + gap;
    return { panel, run: r.run };
  });
  return withFronts(views, frontParts(c, all));
}
