// Dělení ploch na panelu výkresu obkladu (návrh dělení ploch 3.7): díly s políčky v rovině panelu (u po líci,
// v nad čistou podlahou) a hranice mezi různými díly (a mezi dílem a zónou) – pro kresbu, kóty, přichycení
// a zásah myší. Čára uvnitř sloučeného dílu hranicí není.
import type { CellRect } from '../division/cells.ts';
import { divisionAt, divisionFor } from '../division/data.ts';
import { boxExtent, flatTypeId } from '../division/flat.ts';
import { faceKey, type FaceSide } from '../covering/types.ts';
import type { Id } from '../ids/index.ts';
import { runExtent } from '../division/extent.ts';
import { partRects, partsOn, rectsBox, runLayout, type RunLayout } from '../division/layout.ts';
import type { DividerDir, DivisionPart, SurfaceDivision } from '../division/types.ts';
import type { RunExtent } from '../division/segments.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Room } from '../room/types.ts';
import type { RoomElevationPanel } from './panels.ts';

export interface PanelPart {
  readonly part: DivisionPart;
  readonly rects: readonly CellRect[];
  readonly box: CellRect;
}

/**
 * Hranice dílu: svislá (u = pos, v od a do b), vodorovná (v = pos, u od a do b) nebo šikmá (`free`, pos =
 * NaN); krajní body `p`, `q` u všech směrů; id čáry nebo `z<i>`.
 */
export interface PanelBoundary {
  readonly id: string;
  readonly dir: DividerDir;
  readonly pos: number;
  readonly a: number;
  readonly b: number;
  readonly p: Vec2;
  readonly q: Vec2;
}

/** Úsek líce panelu (klíč `wallId:strana/úsek`). */
export const panelRun = (p: RoomElevationPanel): number => Number(p.key.split('/')[1] ?? 0) || 0;

/** Klíč plochy dělení panelu: líc `wallId:strana`, nebo `floor` / `ceiling` (D3b). */
export const panelSurface = (p: RoomElevationPanel): string =>
  p.place === 'wall' ? faceKey(p.wallId as Id, p.side as FaceSide) : p.place;

/** Rozměry dělení panelu (úsek líce, nebo obálka podlahy / stropu). */
export const panelExtent = (room: Room, p: RoomElevationPanel): RunExtent =>
  p.place === 'wall'
    ? runExtent(room, p.wallId as Id, p.side as FaceSide, p.box.u1, p.box.v0, p.box.v1, p.openings)
    : boxExtent(p.box, flatTypeId(room, p.place));

const cache = new WeakMap<RoomElevationPanel, WeakMap<Room, RunLayout | null>>();

/** Dělení plochy panelu: líc stěny, nebo podlaha / strop (D3); null u panelu bez plochy. */
export function panelDivision(room: Room, p: RoomElevationPanel): SurfaceDivision | null {
  if (p.slope) return null;
  if (p.place !== 'wall') return divisionAt(room, p.place);
  return p.wallId && p.side ? divisionFor(room, p.wallId, p.side) : null;
}

/** Rozvržení dělení na panelu (null u plochy bez dělení). */
export function panelLayout(room: Room, p: RoomElevationPanel): RunLayout | null {
  const div = panelDivision(room, p);
  if (!div) return null;
  const m = cache.get(p) ?? new WeakMap<Room, RunLayout | null>();
  cache.set(p, m);
  if (m.has(room)) return m.get(room) ?? null;
  const l =
    div.dividers.length || div.parts.length ? runLayout(div, panelRun(p), panelExtent(room, p)) : null;
  m.set(room, l);
  return l;
}

/** Díly na panelu (v pořadí dělení). */
export function panelParts(room: Room, p: RoomElevationPanel): PanelPart[] {
  const l = panelLayout(room, p);
  const div = panelDivision(room, p);
  if (!l || !div) return [];
  return partsOn(div, l).flatMap((part) => {
    const rects = partRects(l, part.id);
    const box = rectsBox(rects);
    return box ? [{ part, rects, box }] : [];
  });
}

/** Kus hranice se směrem čáry `known` (bez čáry podle bodů) mezi body p, q (seřazené zleva / zdola). */
function piece(known: DividerDir | undefined, id: string, p: Vec2, q: Vec2): PanelBoundary {
  const [a, b] = p.x < q.x - 1e-6 || (Math.abs(p.x - q.x) <= 1e-6 && p.y < q.y) ? [p, q] : [q, p];
  const dir = known ?? (Math.abs(a.x - b.x) < 0.5 ? 'v' : Math.abs(a.y - b.y) < 0.5 ? 'h' : 'free');
  if (dir === 'v') return { id, dir, pos: a.x, a: a.y, b: b.y, p: a, q: b };
  if (dir === 'h') return { id, dir, pos: a.y, a: a.x, b: b.x, p: a, q: b };
  return { id, dir, pos: NaN, a: 0, b: Math.hypot(b.x - a.x, b.y - a.y), p: a, q: b };
}

/** Spojí navazující kusy hranice na stejné čáře. */
function joined(list: PanelBoundary[]): PanelBoundary[] {
  const out: PanelBoundary[] = [];
  const sorted = [...list].sort((x, y) =>
    x.id < y.id ? -1 : x.id > y.id ? 1 : x.p.x - y.p.x || x.p.y - y.p.y,
  );
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (
      last &&
      last.id === s.id &&
      last.dir === s.dir &&
      Math.hypot(last.q.x - s.p.x, last.q.y - s.p.y) < 0.5
    )
      out[out.length - 1] = piece(s.dir, s.id, last.p, s.q);
    else out.push(s);
  }
  return out;
}

/** Hranice mezi různými díly a mezi dílem a zónou (bez okraje panelu). */
export function panelBoundaries(room: Room, p: RoomElevationPanel): PanelBoundary[] {
  const l = panelLayout(room, p);
  if (!l || !l.owner.some((o) => o !== null)) return [];
  const g = l.grid;
  const byId = new Map(l.segs.map((s) => [s.id, s]));
  const own = (tile: number) => {
    const k = g.cellOf[tile] ?? -1;
    return k < 0 ? null : (l.owner[k] ?? null);
  };
  const out = g.links.flatMap((k) => {
    const [a, b] = [own(k.a), own(k.b)];
    if (a === b || (a === null && b === null)) return [];
    const seg = k.seg ? byId.get(k.seg) : undefined;
    return [piece(seg?.dir, k.seg ?? '', k.p, k.q)];
  });
  return joined(out);
}
