// Povrchy místností při sloučení dvou stěn (nález NJ-1): přepisy zón, dělení ploch a počátky spárořezu zaniklé
// stěny přejdou na výslednou (základ 14 – logické klíče `wallId:strana`). Vidí-li místnost obě stěny, drží líc
// zóny první a povrch druhé zůstane na místě jako díly (merge-division.ts). Co se nepodaří udržet, se ohlásí.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putRooms } from '../model/update.ts';
import { openingsOf } from '../opening/geometry.ts';
import type { Room } from '../room/types.ts';
import { divisionAt } from '../division/data.ts';
import { faceExtents } from '../division/extent.ts';
import { settle } from '../division/settle.ts';
import { faceData, FACE_FIELDS, hasKeys, mapKeys, onFace } from './face-keys.ts';
import type { FaceRun } from './faces.ts';
import { placeFace, type Draft } from './merge-division.ts';
import { roomRuns } from './pick.ts';
import { intersectPolys, polygonsArea, type PlanePolygon } from './polygon.ts';
import { roomSurfaces } from './surfaces.ts';
import { roomTiling, type SurfaceTiling } from './tiles.ts';
import type { FaceSide, RoomCoverings } from './types.ts';
import { zonesFor } from './zones.ts';

export interface MergedPair {
  /** Zbylá a zaniklá stěna. */
  readonly keptId: Id;
  readonly lostId: Id;
  /** Konec zbylé stěny, kterým se prodloužila. */
  readonly end: 'start' | 'end';
  readonly sameDirection: boolean;
}

/**
 * Strana protisměrné stěny na výsledné: čela se prohodí, líce ne – ref / opp je pořadí vrstev a to mají
 * slučované stěny na stejném místě (`mergeBlock`).
 */
export const TURNED = { ref: 'ref', opp: 'opp', start: 'end', end: 'start' } as const;
const runsOn = (runs: readonly FaceRun[], wallId: Id, side: FaceSide) =>
  runs.filter((r) => r.wallId === wallId && r.side === side);

/** Úsek výsledného líce, na kterém leží střed úseku původní stěny. */
function hostRun(runs: readonly FaceRun[], R: FaceRun): number {
  const mid = R.at(R.length / 2).point;
  return runs.findIndex((P) => {
    const u = P.uOf(mid);
    const q = P.at(Math.max(0, Math.min(P.length, u))).point;
    return u >= -1 && u <= P.length + 1 && Math.hypot(q.x - mid.x, q.y - mid.y) < 5;
  });
}

interface Face {
  readonly before: Model;
  readonly after: Model;
  readonly room: Room;
  /** Klíč líce zbylé a zaniklé stěny. */
  readonly kept: string;
  readonly lost: string;
  readonly side: FaceSide;
  readonly old: readonly FaceRun[];
  readonly now: readonly FaceRun[];
  readonly pair: MergedPair;
}

const ownOrigin = (t: SurfaceTiling) => Math.abs(t.offset.x) > 1e-6 || Math.abs(t.offset.y) > 1e-6;

/** Spárořezy líců obou stěn před sloučením, které mají uložený posun. */
const movedTilings = (f: Face): SurfaceTiling[] =>
  roomTiling(f.before, f.room).filter(
    (t) =>
      t.surface.place === 'wall' &&
      [f.kept, f.lost].includes(`${t.surface.wallId}:${t.surface.side}`) &&
      ownOrigin(t),
  );

/** Stěna, jejíž zóny dostane výsledný líc: ostění otvorů bere jen zóny líce, díly na něj nejdou. */
function zoneOwner(m: Model, { keptId, lostId }: MergedPair): Id {
  return openingsOf(m, keptId).length || !openingsOf(m, lostId).length ? keptId : lostId;
}

/** Líc, který místnost vidí na obou stěnách; null = výsledný líc se nepodařilo najít. */
function joined(f: Face): Room | null {
  const { room, after, pair } = f;
  const c = room.coverings as RoomCoverings;
  const tilings = movedTilings(f);
  // Bez počátků spárořezu obou stěn: zapíšou se znovu podle polohy.
  const bare = mapKeys(c, (k) => (onFace(k, f.lost) ? null : k));
  const { tileOrigins, wallOverrides, ...rest } = bare;
  const baseId = zoneOwner(f.before, pair);
  const { [f.kept]: _zones, ...others } = wallOverrides ?? {};
  const own = c.wallOverrides?.[baseId === pair.keptId ? f.kept : f.lost];
  const overrides = own ? { ...others, [f.kept]: own } : others;
  const kept = Object.entries(tileOrigins ?? {}).filter(([k]) => !onFace(k, f.kept));
  const base: Room = {
    ...room,
    coverings: {
      ...rest,
      ...(Object.keys(overrides).length && { wallOverrides: overrides }),
      tileOrigins: Object.fromEntries(kept),
    },
  };
  const zones = zonesFor(base, pair.keptId, f.side);
  const exts = faceExtents(after, base, pair.keptId, f.side);
  const draft: Draft = { dividers: [], parts: [] };
  // Nejdřív stěna, jejíž zóny platí: její čáry a díly si nechají svá označení.
  const order = [...f.old].sort((a, b) => +(a.wallId !== baseId) - +(b.wallId !== baseId));
  for (const R of order) {
    const run = runsOn(f.old, R.wallId, R.side).indexOf(R);
    const j = hostRun(f.now, R);
    const [P, ext] = [f.now[j], exts[j]];
    if (!P || !ext) return null;
    const pinned = (zone: number) =>
      !c.tileWrap &&
      tilings.some((t) => {
        const s = t.surface;
        return s.wallId === R.wallId && !s.region && (s.run ?? 0) === run && s.zone === zone;
      });
    const old = {
      run,
      R,
      zones: zonesFor(room, R.wallId, R.side),
      division: divisionAt(room, `${R.wallId}:${R.side}`),
      base: R.wallId === baseId,
      pinned,
    };
    placeFace(draft, old, { run: j, P, ext, zones });
  }
  const { division } = settle(draft, exts);
  const { [f.kept]: _old, ...away } = rest.divisions ?? {};
  const divisions = division.parts.length ? { ...away, [f.kept]: division } : away;
  const next: Room = { ...base, coverings: { ...base.coverings, divisions } };
  return withOrigins(f, next, tilings);
}

/** Část výsledného líce, na které leží nejvíc z části `polys` posunuté o `dx`. */
function mostCommon(list: readonly SurfaceTiling[], polys: readonly PlanePolygon[], dx: number) {
  const move = (q: Vec2) => ({ x: q.x + dx, y: q.y });
  const old = polys.map((p) => ({ outer: p.outer.map(move), holes: p.holes.map((h) => h.map(move)) }));
  return list
    .map((x) => ({ x, area: polygonsArea(intersectPolys(x.polygons, old)) }))
    .sort((a, b) => b.area - a.area)
    .find((r) => r.area > 1)?.x;
}

/** Spárořezy s vlastním počátkem zůstanou na místě: posun se spočítá vůči novému bodu zarovnání. */
function withOrigins(f: Face, room: Room, tilings: readonly SurfaceTiling[]): Room {
  const now = roomTiling(putRooms(f.after, [room]), room).filter(
    (t) => t.surface.place === 'wall' && `${t.surface.wallId}:${t.surface.side}` === f.kept,
  );
  const own: Record<string, Vec2> = {};
  for (const t of tilings) {
    const wallId = t.surface.wallId as Id;
    const R = runsOn(f.old, wallId, t.surface.side as FaceSide)[t.surface.run ?? 0];
    const j = R ? hostRun(f.now, R) : -1;
    const P = f.now[j];
    if (!R || !P) continue;
    const dx = P.uOf(R.at(0).point);
    const same = now.filter((x) => x.type.id === t.type.id && (x.surface.run ?? 0) === j);
    const to = mostCommon(same, t.polygons, dx);
    if (!to?.originKey || own[to.originKey]) continue;
    const { origin } = t.layout;
    const r = (x: number) => Math.round(x * 1000) / 1000;
    own[to.originKey] = { x: r(origin.x + dx - to.layout.anchor.x), y: r(origin.y - to.layout.anchor.y) };
  }
  const { tileOrigins, divisions, ...c } = room.coverings as RoomCoverings;
  const all = { ...tileOrigins, ...own };
  return {
    ...room,
    coverings: {
      ...c,
      ...(divisions && Object.keys(divisions).length && { divisions }),
      ...(Object.keys(all).length && { tileOrigins: all }),
    },
  };
}

/** Povrchy jednoho líce výsledné stěny; `lost` = něco se nepodařilo udržet. */
function mergeSide(f: Face): { room: Room; lost: boolean } {
  const c = f.room.coverings as RoomCoverings;
  const sees = (key: string) => f.old.some((r) => `${r.wallId}:${r.side}` === key);
  const drop = mapKeys(c, (k) => (onFace(k, f.lost) ? null : k));
  const take = mapKeys(c, (k) =>
    onFace(k, f.kept) ? null : onFace(k, f.lost) ? f.kept + k.slice(f.lost.length) : k,
  );
  if (!hasKeys(c, f.kept) && !hasKeys(c, f.lost)) return { room: f.room, lost: false };
  if (sees(f.kept) && sees(f.lost)) {
    const room = joined(f);
    return { room: room ?? { ...f.room, coverings: drop }, lost: !room };
  }
  if (sees(f.kept)) return { room: { ...f.room, coverings: drop }, lost: false };
  // Místnost, která obě stěny nevidí (není uzavřená): povrch zaniklé stěny přejde, jen když zbylá svůj nemá.
  if (sees(f.lost) || !hasKeys(c, f.kept)) return { room: { ...f.room, coverings: take }, lost: false };
  const lost = hasKeys(c, f.lost) && faceData(c, f.lost) !== faceData(c, f.kept);
  return { room: { ...f.room, coverings: drop }, lost };
}

/** Plocha úprav na obou stěnách podle typu (mm²) – kontrola, že se nic neztratilo. */
function areas(m: Model, room: Room, ids: readonly Id[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of roomSurfaces(m, room))
    if (s.wallId && ids.includes(s.wallId) && s.typeId) out.set(s.typeId, (out.get(s.typeId) ?? 0) + s.area);
  return out;
}

/** O kolik se smí lišit plocha jedné úpravy (mm²), než se to ohlásí. */
const AREA_TOL = 20000;

function changed(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  return [...new Set([...a.keys(), ...b.keys()])].some(
    (k) => Math.abs((a.get(k) ?? 0) - (b.get(k) ?? 0)) > AREA_TOL,
  );
}

function mergeRoom(before: Model, after: Model, room: Room, pair: MergedPair): { room: Room; lost: boolean } {
  const { keptId, lostId } = pair;
  const old = roomRuns(before, room).filter((r) => r.wallId === keptId || r.wallId === lostId);
  const now = roomRuns(after, room);
  let [out, lost] = [room, false];
  for (const side of ['ref', 'opp', 'start', 'end'] as const) {
    const from = pair.sameDirection ? side : TURNED[side];
    const [kept, gone] = [`${keptId}:${side}`, `${lostId}:${from}`];
    if (side === 'start' || side === 'end') {
      // Čela v uzlu zanikla; vzdálené čelo zaniklé stěny je teď čelem výsledné.
      const c = out.coverings as RoomCoverings;
      const far = side === pair.end;
      const key = (k: string) =>
        far && onFace(k, kept) ? null : onFace(k, gone) ? (far ? kept + k.slice(gone.length) : null) : k;
      if (hasKeys(c, kept) || hasKeys(c, gone)) out = { ...out, coverings: mapKeys(c, key) };
      continue;
    }
    const own = old.filter((r) => [kept, gone].includes(`${r.wallId}:${r.side}`));
    const face = { before, after, room: out, kept, lost: gone, side, old: own, pair };
    const r = mergeSide({ ...face, now: runsOn(now, keptId, side) });
    [out, lost] = [r.room, lost || r.lost];
  }
  return {
    room: out,
    lost:
      lost || changed(areas(before, room, [keptId, lostId]), areas(putRooms(after, [out]), out, [keptId])),
  };
}

/** Model po sloučení stěn s povrchy místností obou stěn; `notes` = kde se povrch nepodařilo udržet celý. */
export function mergeFaceCoverings(
  before: Model,
  after: Model,
  pair: MergedPair,
): { model: Model; notes: string[] } {
  const notes: string[] = [];
  const rooms = Object.values(before.rooms).flatMap((room) => {
    const c = room.coverings;
    const mine = (k: string) => k.startsWith(`${pair.keptId}:`) || k.startsWith(`${pair.lostId}:`);
    if (!c || !FACE_FIELDS.some((f) => Object.keys(c[f] ?? {}).some(mine))) return [];
    const r = mergeRoom(before, after, room, pair);
    if (r.lost)
      notes.push(
        `Místnost ${[room.number, room.name].filter(Boolean).join(' ')}: povrchy sloučených stěn se nepodařilo ` +
          'zachovat celé – zkontroluj výkres obkladu',
      );
    return [r.room];
  });
  return { model: rooms.length ? putRooms(after, rooms) : after, notes };
}
