// Dělení ploch na panelu výkresu obkladu (návrh dělení ploch 3.7): díly s políčky v rovině panelu (u po líci,
// v nad čistou podlahou) a hranice mezi různými díly (a mezi dílem a zónou) – pro kresbu, kóty, přichycení
// a zásah myší. Čára uvnitř sloučeného dílu hranicí není.
import type { CellRect } from '../division/cells.ts';
import { divisionFor } from '../division/data.ts';
import { runExtent } from '../division/extent.ts';
import { partRects, partsOn, rectsBox, runLayout, type RunLayout } from '../division/layout.ts';
import type { DivisionPart } from '../division/types.ts';
import type { Room } from '../room/types.ts';
import type { RoomElevationPanel } from './panels.ts';

export interface PanelPart {
  readonly part: DivisionPart;
  readonly rects: readonly CellRect[];
  readonly box: CellRect;
}

/** Hranice dílu: svislá (u = pos, v od a do b) nebo vodorovná (v = pos, u od a do b); id čáry nebo `z<i>`. */
export interface PanelBoundary {
  readonly id: string;
  readonly dir: 'v' | 'h';
  readonly pos: number;
  readonly a: number;
  readonly b: number;
}

/** Úsek líce panelu (klíč `wallId:strana/úsek`). */
export const panelRun = (p: RoomElevationPanel): number => Number(p.key.split('/')[1] ?? 0) || 0;

const cache = new WeakMap<RoomElevationPanel, WeakMap<Room, RunLayout | null>>();

/** Rozvržení dělení na panelu stěny (null u podlahy, stropu a líce bez dělení). */
export function panelLayout(room: Room, p: RoomElevationPanel): RunLayout | null {
  if (p.place !== 'wall' || !p.wallId || !p.side) return null;
  const m = cache.get(p) ?? new WeakMap<Room, RunLayout | null>();
  cache.set(p, m);
  if (m.has(room)) return m.get(room) ?? null;
  const div = divisionFor(room, p.wallId, p.side);
  const ext = runExtent(room, p.wallId, p.side, p.box.u1, p.box.v0, p.box.v1);
  const l = div.dividers.length || div.parts.length ? runLayout(div, panelRun(p), ext) : null;
  m.set(room, l);
  return l;
}

/** Díly na panelu stěny (v pořadí dělení). */
export function panelParts(room: Room, p: RoomElevationPanel): PanelPart[] {
  const l = panelLayout(room, p);
  if (!l || !p.wallId || !p.side) return [];
  return partsOn(divisionFor(room, p.wallId, p.side), l).flatMap((part) => {
    const rects = partRects(l, part.id);
    const box = rectsBox(rects);
    return box ? [{ part, rects, box }] : [];
  });
}

/** Spojí navazující kusy hranice na stejné čáře. */
function joined(list: PanelBoundary[]): PanelBoundary[] {
  const out: PanelBoundary[] = [];
  const sorted = [...list].sort((x, y) =>
    x.dir < y.dir ? -1 : x.dir > y.dir ? 1 : x.pos - y.pos || x.a - y.a,
  );
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (
      last &&
      last.id === s.id &&
      last.dir === s.dir &&
      Math.abs(last.pos - s.pos) < 0.5 &&
      Math.abs(last.b - s.a) < 0.5
    )
      out[out.length - 1] = { ...last, b: s.b };
    else out.push(s);
  }
  return out;
}

/** Hranice mezi různými díly a mezi dílem a zónou (bez okraje panelu). */
export function panelBoundaries(room: Room, p: RoomElevationPanel): PanelBoundary[] {
  const l = panelLayout(room, p);
  if (!l || !l.owner.some((o) => o !== null)) return [];
  const g = l.grid;
  const own = (i: number, j: number) => {
    const k = g.at[i]?.[j] ?? -1;
    return k < 0 ? null : (l.owner[k] ?? null);
  };
  const segAt = (dir: 'v' | 'h', pos: number, mid: number) =>
    l.segs.find((s) => s.dir === dir && Math.abs(s.pos - pos) < 0.5 && mid >= s.a - 0.5 && mid <= s.b + 0.5)
      ?.id ?? '';
  const out: PanelBoundary[] = [];
  for (let i = 0; i + 1 < g.xs.length; i++)
    for (let j = 0; j + 1 < g.ys.length; j++) {
      const [u0, u1, v0, v1] = [
        g.xs[i] as number,
        g.xs[i + 1] as number,
        g.ys[j] as number,
        g.ys[j + 1] as number,
      ];
      const a = own(i, j);
      if (i + 2 < g.xs.length) {
        const b = own(i + 1, j);
        if (a !== b && (a !== null || b !== null))
          out.push({ id: segAt('v', u1, (v0 + v1) / 2), dir: 'v', pos: u1, a: v0, b: v1 });
      }
      if (j + 2 < g.ys.length) {
        const b = own(i, j + 1);
        if (a !== b && (a !== null || b !== null))
          out.push({ id: segAt('h', v1, (u0 + u1) / 2), dir: 'h', pos: v1, a: u0, b: u1 });
      }
    }
  return joined(out);
}
