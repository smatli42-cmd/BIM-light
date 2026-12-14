// Dělení ploch místnosti spočítané z modelu: rozvržení úseků každé plochy s dělením a seznam dílů
// s políčky a obálkou – pro dotazy, výkres, výkaz a příkazy (jeden výpočet, výsledek se pamatuje pro model).
import { FACE_SIDES, type FaceSide } from '../covering/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import type { CellRect } from './cells.ts';
import { divisionAt } from './data.ts';
import { faceExtents } from './extent.ts';
import { partRects, rectsBox, runLayout, type RunLayout } from './layout.ts';
import { EPS, type RunExtent } from './segments.ts';
import type { DivisionPart, SurfaceDivision } from './types.ts';

export interface FaceDivision {
  readonly key: string;
  readonly wallId: Id;
  readonly side: FaceSide;
  readonly division: SurfaceDivision;
  readonly exts: readonly RunExtent[];
  readonly layouts: readonly RunLayout[];
}

export interface PartInfo {
  readonly key: string;
  readonly wallId: Id;
  readonly side: FaceSide;
  readonly run: number;
  readonly part: DivisionPart;
  readonly rects: readonly CellRect[];
  readonly box: CellRect;
  /** Díl sahá ke stropu (vršek úseku). */
  readonly toCeiling: boolean;
}

/** `wallId:strana` → stěna a strana (null u podlahy / stropu a poškozeného klíče). */
export function parseFaceKey(key: string): { wallId: Id; side: FaceSide } | null {
  const i = key.lastIndexOf(':');
  const side = key.slice(i + 1) as FaceSide;
  return i > 0 && FACE_SIDES.includes(side) ? { wallId: key.slice(0, i), side } : null;
}

const cache = new WeakMap<Model, Map<string, FaceDivision | null>>();

/** Dělení plochy `key` místnosti s rozvržením úseků (null = plocha místnost neohraničuje). */
export function faceDivision(model: Model, room: Room, key: string): FaceDivision | null {
  const m = cache.get(model) ?? new Map<string, FaceDivision | null>();
  cache.set(model, m);
  const ck = `${room.id}|${key}`;
  if (m.has(ck)) return m.get(ck) ?? null;
  const f = parseFaceKey(key);
  const exts = f ? faceExtents(model, room, f.wallId, f.side) : [];
  const division = divisionAt(room, key);
  const out =
    f && exts.length
      ? { key, ...f, division, exts, layouts: exts.map((e, run) => runLayout(division, run, e)) }
      : null;
  m.set(ck, out);
  return out;
}

/** Díly všech ploch místnosti (jen díly, které na svém úseku mají buňku). */
export function roomParts(model: Model, room: Room): PartInfo[] {
  return Object.keys(room.coverings?.divisions ?? {}).flatMap((key) => {
    const f = faceDivision(model, room, key);
    if (!f) return [];
    return f.layouts.flatMap((l) =>
      f.division.parts
        .filter((p) => (p.run ?? 0) === l.run)
        .flatMap((part): PartInfo[] => {
          const rects = partRects(l, part.id);
          const box = rectsBox(rects);
          if (!box) return [];
          const toCeiling = box.v1 >= l.ext.vt - EPS;
          return [{ key, wallId: f.wallId, side: f.side, run: l.run, part, rects, box, toCeiling }];
        }),
    );
  });
}

/**
 * Typy úprav dílů uložených v místnosti (bez geometrie – výkazy použití, náhrada typu); `walls` = jen díly
 * líců stěn (bez podlahy a stropu, D3).
 */
export const divisionTypeIds = (room: Room, walls = false): (Id | null)[] =>
  Object.entries(room.coverings?.divisions ?? {})
    .filter(([k]) => !walls || parseFaceKey(k) !== null)
    .flatMap(([, d]) => (Array.isArray(d?.parts) ? d.parts.map((p) => p.typeId) : []));
