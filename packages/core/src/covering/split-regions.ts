// Plochy na líci při rozdělení stěny (krok C, nález kontroly 2026-12-07): plocha zůstane na svém místě.
// Leží-li celá na jedné části, přejde na ni (hrana navázaná na konec líce se naváže na konec té části);
// plocha přes místo řezu se rozdělí na dvě se stejným id. Počátek spárořezu plochy jde s ní.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { FaceRun } from './faces.ts';
import { roomRuns } from './pick.ts';
import { edgeU, regionEdgeAt } from './regions.ts';
import type { CoveringRegion, RegionEdge } from './types.ts';

type Runs = ReadonlyMap<string, readonly FaceRun[]>;

function runsByFace(model: Model, room: Room): Runs {
  const out = new Map<string, FaceRun[]>();
  for (const r of roomRuns(model, room)) {
    const k = `${r.wallId}:${r.side}`;
    out.set(k, [...(out.get(k) ?? []), r]);
  }
  return out;
}

/** Nová hrana: neoříznutá drží navázání původní hrany, oříznutá se naváže na konec, kde je řez. */
function edge(u: number, raw: number, len: number, from: RegionEdge['from']): RegionEdge {
  if (Math.abs(u - raw) < 0.5) return regionEdgeAt(u, len, from);
  return regionEdgeAt(u, len, u < len / 2 ? 'start' : 'end');
}

/** Kus plochy (rozsah lo–hi na původním úseku R) na úseku části P, nebo null. */
export function regionPiece(r: CoveringRegion, R: FaceRun, P: FaceRun, run: number): CoveringRegion | null {
  const a = edgeU(r.u0, R.length);
  const b = edgeU(r.u1, R.length);
  const [lo, hi] = a <= b ? [r.u0, r.u1] : [r.u1, r.u0];
  const uLo = Math.min(a, b);
  const uHi = Math.max(a, b);
  const pa = P.uOf(R.at(uLo).point);
  const pb = P.uOf(R.at(uHi).point);
  const clamp = (u: number) => Math.max(0, Math.min(P.length, u));
  const s0 = clamp(Math.min(pa, pb));
  const s1 = clamp(Math.max(pa, pb));
  if (s1 - s0 <= 0.5) return null;
  const mid: Vec2 = P.at((s0 + s1) / 2).point;
  const back = R.uOf(mid);
  if (back < uLo - 1 || back > uHi + 1) return null;
  const forward = pa <= pb;
  const e0 = edge(s0, Math.min(pa, pb), P.length, (forward ? lo : hi).from);
  const e1 = edge(s1, Math.max(pa, pb), P.length, (forward ? hi : lo).from);
  const { run: _run, ...rest } = r;
  return { ...rest, ...(run > 0 && { run }), u0: e0, u1: e1 };
}

/** Plochy líců původní stěny rozdělené na části `parts` (první nese id původní stěny). */
function roomRegions(before: Model, after: Model, room: Room, wallId: Id, parts: readonly Id[]): Room {
  const c = room.coverings;
  const old = c?.wallRegions;
  if (!c || !old || !Object.keys(old).some((k) => k.startsWith(`${wallId}:`))) return room;
  const prev = before.rooms[room.id];
  if (!prev) return room;
  const R = runsByFace(before, prev);
  const P = runsByFace(after, room);
  const next: Record<string, CoveringRegion[]> = {};
  for (const [k, list] of Object.entries(old)) {
    const [w, side] = k.split(':');
    if (w !== wallId) {
      next[k] = [...list];
      continue;
    }
    for (const r of list) {
      const src = R.get(k)?.[r.run ?? 0];
      const pieces = src
        ? parts.flatMap((p) =>
            (P.get(`${p}:${side}`) ?? []).map((run, j) => ({
              key: `${p}:${side}`,
              x: regionPiece(r, src, run, j),
            })),
          )
        : [{ key: k, x: r }];
      for (const { key, x } of pieces) if (x) next[key] = [...(next[key] ?? []), x];
    }
  }
  const tileOrigins = c.tileOrigins && originsFor(c.tileOrigins, next, wallId, parts);
  return { ...room, coverings: { ...c, wallRegions: next, ...(tileOrigins && { tileOrigins }) } };
}

/** Počátky ploch: kopie původního na každou část, kde plocha leží; jinde se smaže. */
function originsFor(
  origins: Readonly<Record<string, { x: number; y: number }>>,
  regions: Readonly<Record<string, readonly CoveringRegion[]>>,
  wallId: Id,
  parts: readonly Id[],
): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  for (const [k, v] of Object.entries(origins)) {
    const [face, rest] = k.split('#');
    const [w, side] = (face ?? '').split(':');
    if (rest === undefined || !parts.includes(w ?? '')) {
      out[k] = v;
      continue;
    }
    // Klíč plochy i její části (`#p1`, `#p1/p0`).
    const id = rest.split('/')[0];
    const src = origins[`${wallId}:${side}#${rest}`] ?? v;
    for (const p of parts) {
      if (regions[`${p}:${side}`]?.some((r) => r.id === id)) out[`${p}:${side}#${rest}`] = src;
    }
  }
  return out;
}

/** Model po rozdělení stěny `wallId` na části `parts`: plochy na líci u správné části a na svém místě. */
export function splitFaceRegions(before: Model, after: Model, wallId: Id, parts: readonly Id[]): Model {
  let changed = false;
  const rooms = Object.fromEntries(
    Object.entries(after.rooms).map(([id, r]) => {
      const x = roomRegions(before, after, r, wallId, parts);
      if (x !== r) changed = true;
      return [id, x];
    }),
  );
  return changed ? { ...after, rooms } : after;
}
