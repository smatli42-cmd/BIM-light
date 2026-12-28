// Dělení ploch na líci při rozdělení stěny (návrh dělení ploch Rozhodl Code 8; dřív plochy přes zóny,
// nález kontroly 2026-12-07): čáry zůstanou na svém místě na té části, kde leží, čáry mimo část se zahodí
// (díl za nimi se vyhodnotí podle strany, na které část leží); díly se pak spočítají znovu na části
// (`settle`), díl přes místo řezu je na obou částech se stejným id. Počátek spárořezu dílu jde s ním.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { divisionAt } from '../division/data.ts';
import { faceExtents } from '../division/extent.ts';
import { partRun } from '../division/layout.ts';
import { settle } from '../division/settle.ts';
import type { Divider, DividerAt, SurfaceDivision } from '../division/types.ts';
import type { FaceRun } from './faces.ts';
import { freeOnPart } from './split-free.ts';
import { roomRuns } from './pick.ts';

type Runs = ReadonlyMap<string, readonly FaceRun[]>;
type Origins = Readonly<Record<string, { x: number; y: number }>>;

function runsByFace(model: Model, room: Room): Runs {
  const out = new Map<string, FaceRun[]>();
  for (const r of roomRuns(model, room)) {
    const k = `${r.wallId}:${r.side}`;
    out.set(k, [...(out.get(k) ?? []), r]);
  }
  return out;
}

/** Poloha svislé čáry vázané na konec líce (čára od otvoru a šikmá jdou s otvorem / body: NaN). */
export const posOf = (d: Divider, len: number) =>
  d.dir !== 'v' ? NaN : d.at.from === 'end' ? len - d.at.d : d.at.from === 'start' ? d.at.d : NaN;

/** Vazba svislé čáry v `u` na části: drží původní konec, leží-li konec líce i na části, jinak bližší konec. */
export function bind(d: Divider, u: number, R: FaceRun, P: FaceRun): DividerAt {
  const keepStart = d.at.from === 'start' && Math.abs(P.uOf(R.at(0).point)) < 1;
  const keepEnd = d.at.from === 'end' && Math.abs(P.uOf(R.at(R.length).point) - P.length) < 1;
  const r = (x: number) => Math.round(x * 10) / 10;
  if (keepStart || (!keepEnd && u <= P.length / 2)) return { from: 'start', d: r(u) };
  return { from: 'end', d: r(P.length - u) };
}

/**
 * Dělení úseku `r` líce R přenesené na úsek `j` části P (bez přepočtu dílů), nebo null, když část úsek
 * nepřekrývá. Podpis s čarou mimo část: strana, na které část leží, se vypustí; opačná podpis zruší.
 */
export function divisionPiece(
  div: SurfaceDivision,
  r: number,
  R: FaceRun,
  P: FaceRun,
  j: number,
): SurfaceDivision | null {
  const back = R.uOf(P.at(P.length / 2).point);
  if (back < -1 || back > R.length + 1) return null;
  const own = div.dividers.filter((d) => partRun(d) === r);
  const pos = new Map(
    own.map((d) => {
      const u = posOf(d, R.length);
      return [d.id, Number.isNaN(u) ? NaN : P.uOf(R.at(u).point)];
    }),
  );
  const free = new Map(own.map((d) => [d.id, freeOnPart(d, R, P)]));
  const sideOf = (id: string): '+' | '-' | null => {
    const f = free.get(id);
    if (f && 'side' in f) return f.side;
    const u = pos.get(id);
    if (u === undefined || Number.isNaN(u)) return null;
    return u <= 0.5 ? '+' : u >= P.length - 0.5 ? '-' : null;
  };
  const out = new Set(own.filter((d) => sideOf(d.id) !== null).map((d) => d.id));
  // Vodorovná čára, jejíž oba konce jsou za stejným okrajem části, na části neleží.
  for (const d of own)
    if (d.dir === 'h') {
      const [a, b] = d.ends.map(sideOf);
      if (a && a === b) out.add(d.id);
    }
  const run = j > 0 ? { run: j } : {};
  const dividers = own
    .filter((d) => !out.has(d.id))
    .map((d): Divider => {
      const { run: _r, ...rest } = d;
      const ends = d.ends.map((e) => (out.has(e) ? 'edge' : e)) as [string, string];
      const u = pos.get(d.id) as number;
      const at = d.dir === 'v' && !Number.isNaN(u) ? bind(d, u, R, P) : d.at;
      const f = free.get(d.id);
      if (f && 'pts' in f) return { ...rest, ...run, at: f.pts[0].u, pts: f.pts, ends };
      return { ...rest, ...run, at, ends };
    });
  return { dividers, parts: partsOnPiece(div.parts, r, j, out, sideOf) };
}

/** Díly úseku `r` na části: podpis s čarou mimo část – strana části zůstane, opačná podpis zruší. */
function partsOnPiece(
  all: SurfaceDivision['parts'],
  r: number,
  j: number,
  out: ReadonlySet<string>,
  sideOf: (id: string) => '+' | '-' | null,
): SurfaceDivision['parts'] {
  const run = j > 0 ? { run: j } : {};
  return all
    .filter((p) => partRun(p) === r)
    .flatMap((p) => {
      const cells = p.cells.flatMap((sig) => {
        const terms = sig.split(' ').filter(Boolean);
        if (terms.some((t) => out.has(t.slice(0, -1)) && sideOf(t.slice(0, -1)) !== t.slice(-1))) return [];
        return [terms.filter((t) => !out.has(t.slice(0, -1))).join(' ')];
      });
      const { run: _r, ...rest } = p;
      return cells.length ? [{ ...rest, ...run, cells }] : [];
    });
}

/** Dělení líců původní stěny rozdělené na části `parts` (první nese id původní stěny) a počátky dílů. */
function roomDivisions(before: Model, after: Model, room: Room, wallId: Id, parts: readonly Id[]): Room {
  const c = room.coverings;
  const old = c?.divisions;
  const prev = before.rooms[room.id];
  if (!c || !old || !prev || !Object.keys(old).some((k) => k.startsWith(`${wallId}:`))) return room;
  const R = runsByFace(before, prev);
  const P = runsByFace(after, room);
  const next: Record<string, SurfaceDivision> = {};
  for (const [k, d] of Object.entries(old)) {
    const [w, side] = k.split(':');
    if (w !== wallId) {
      next[k] = d;
      continue;
    }
    const div = divisionAt(room, k);
    for (const p of parts) {
      const key = `${p}:${side}`;
      const exts = faceExtents(after, room, p, side as 'ref');
      const pieces = (P.get(key) ?? []).flatMap((run, j) =>
        (R.get(k) ?? []).flatMap((src, r) => divisionPiece(div, r, src, run, j) ?? []),
      );
      const merged = { dividers: pieces.flatMap((x) => x.dividers), parts: pieces.flatMap((x) => x.parts) };
      const s = settle(merged, exts).division;
      if (s.parts.length) next[key] = s;
    }
  }
  const tileOrigins = c.tileOrigins && originsFor(c.tileOrigins, next, wallId, parts);
  return { ...room, coverings: { ...c, divisions: next, ...(tileOrigins && { tileOrigins }) } };
}

/** Počátky dílů: kopie původního na každou část, kde díl leží; jinde se smaže. */
function originsFor(
  origins: Origins,
  divs: Readonly<Record<string, SurfaceDivision>>,
  wallId: Id,
  parts: readonly Id[],
) {
  const out: Record<string, { x: number; y: number }> = {};
  for (const [k, v] of Object.entries(origins)) {
    const [face, rest] = k.split('#');
    const [w, side] = (face ?? '').split(':');
    if (rest === undefined || !parts.includes(w ?? '')) {
      out[k] = v;
      continue;
    }
    // Klíč dílu i jeho části (`#p1`, `#p1/p0`).
    const id = rest.split('/')[0];
    const src = origins[`${wallId}:${side}#${rest}`] ?? v;
    for (const p of parts)
      if (divs[`${p}:${side}`]?.parts.some((r) => r.id === id)) out[`${p}:${side}#${rest}`] = src;
  }
  return out;
}

/** Model po rozdělení stěny `wallId` na části `parts`: dělení ploch na líci u správné části a na svém místě. */
export function splitFaceRegions(before: Model, after: Model, wallId: Id, parts: readonly Id[]): Model {
  let changed = false;
  const rooms = Object.fromEntries(
    Object.entries(after.rooms).map(([id, r]) => {
      const x = roomDivisions(before, after, r, wallId, parts);
      if (x !== r) changed = true;
      return [id, x];
    }),
  );
  return changed ? { ...after, rooms } : after;
}
