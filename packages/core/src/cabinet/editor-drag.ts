// Tah v pohledu editoru na čelo (navrh-editor-skrine 2.4, E3): příčka nebo pevná police mění světlost
// přihrádky před ní (přichycení k polovině páru přihrádek a po 10 mm), nastavitelná police se posune po
// 32 mm od dna přihrádky (systém 32, Rozhodl Code 4) a dostane zámek. Alt = bez přichycení (po 1 mm;
// standard-rucni-kresleni 2.12).
// Jádro jen počítá – změnu dělají příkazy cabinet.setSpaceSize a cabinet.setBoard (UI je sloučí do kroku).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { GridPath, GridRect } from '../panel-grid/types.ts';
import { boardBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

export type EditorDragTarget =
  | { readonly kind: 'bar'; readonly path: GridPath; readonly index: number; readonly dir: 'cols' | 'rows' }
  | { readonly kind: 'shelf'; readonly boardId: string }
  | { readonly kind: 'board'; readonly boardId: string; readonly axis: 'x' | 'z' };

/** Krok systému 32 (rozteč děr pro kolíčky polic). */
export const SYSTEM_32 = 32;
const BAR_STEP = 10;

const inside = (r: GridRect, p: Vec2, tol: number) =>
  p.x >= r.x0 - tol && p.x <= r.x1 + tol && p.y >= r.z0 - tol && p.y <= r.z1 + tol;

/** Co jde pod bodem pohledu na čelo táhnout: nastavitelná police, jinak příčka / pevná police. */
export function editorDragAt(m: Model, c: Cabinet, p: Vec2, tol: number): EditorDragTarget | null {
  const q = viewMap(m, c, 'front').from(p);
  const shelf = c.boards.find((b) => {
    if (b.role !== 'shelfAdjustable') return false;
    const k = boardBox(b);
    return inside({ x0: k.x, x1: k.x + k.dx, z0: k.z, z1: k.z + k.dz }, q, tol);
  });
  if (shelf) return { kind: 'shelf', boardId: shelf.id };
  const bar = laidSpaces(c).bars.find((b) => inside(b.rect, q, tol));
  if (bar) return { kind: 'bar', path: bar.path, index: bar.index, dir: bar.dir };
  // Deska korpusu nebo ruční deska (připomínka uživatele 2026-12-13): vodorovná jde nahoru / dolů, bok do stran.
  const board = c.boards.find((b) => {
    if (b.orientation === 'front' || b.role === 'drawerBox') return false;
    const k = boardBox(b);
    return inside({ x0: k.x, x1: k.x + k.dx, z0: k.z, z1: k.z + k.dz }, q, tol);
  });
  return board ? { kind: 'board', boardId: board.id, axis: board.orientation === 'side' ? 'x' : 'z' } : null;
}

/**
 * Nová poloha desky (lokální x u boku, z u vodorovné) po tahu o `delta`: líc desky se přichytí k lícům
 * ostatních desek do `tol` (zarovnání s boky, se stropem), jinak po 1 mm; free = bez přichycení.
 */
export function boardDragPos(
  c: Cabinet,
  t: Extract<EditorDragTarget, { kind: 'board' }>,
  delta: number,
  free: boolean,
  tol: number,
): number | null {
  const b = c.boards.find((x) => x.id === t.boardId);
  if (!b) return null;
  const d = t.axis === 'x' ? 'dx' : 'dz';
  const k = boardBox(b);
  const raw = k[t.axis] + delta;
  if (free) return Math.round(raw);
  const faces = c.boards
    .filter((x) => x.id !== b.id)
    .flatMap((x) => {
      const o = boardBox(x);
      return [o[t.axis], o[t.axis] + o[d]];
    });
  let best = Infinity;
  for (const f of faces)
    for (const v of [f, f - k[d]])
      if (Math.abs(v - raw) <= tol && Math.abs(v - raw) < Math.abs(best - raw)) best = v;
  return Math.round(Number.isFinite(best) ? best : raw);
}

/** Obdélník uzlu přihrádek (přihrádka nebo dělení) podle cesty. */
function nodeRect(c: Cabinet, path: GridPath): GridRect | null {
  const lay = laidSpaces(c);
  const same = (q: GridPath) => q.join() === path.join();
  return lay.spaces.find((s) => same(s.path))?.rect ?? lay.splits.find((s) => same(s.path))?.rect ?? null;
}

const snap = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Nová světlost dílu před příčkou, když osa příčky jde na `pos` (lokální x u sloupců, z u řad).
 * Přichycení: polovina páru (dva sousední díly stejně), jinak po 10 mm; free = po 1 mm.
 */
export function barSize(
  c: Cabinet,
  t: Extract<EditorDragTarget, { kind: 'bar' }>,
  pos: number,
  free: boolean,
  tol: number,
) {
  const a = nodeRect(c, [...t.path, t.index]);
  const b = nodeRect(c, [...t.path, t.index + 1]);
  if (!a || !b) return null;
  const cols = t.dir === 'cols';
  // Díl před příčkou: sloupec vlevo (od x0), řada nad ní (od z1 dolů).
  const start = cols ? a.x0 : a.z1;
  const pair = cols ? b.x1 - a.x0 : a.z1 - b.z0;
  const bar = pair - (cols ? a.x1 - a.x0 + (b.x1 - b.x0) : a.z1 - a.z0 + (b.z1 - b.z0));
  const raw = cols ? pos - start - bar / 2 : start - pos - bar / 2;
  const half = (pair - bar) / 2;
  const size = free ? Math.round(raw) : Math.abs(raw - half) <= tol ? Math.round(half) : snap(raw, BAR_STEP);
  return Math.min(Math.max(size, 50), pair - bar - 50);
}

/** Nová výška nastavitelné police (lokální z spodku): po 32 mm od dna přihrádky, uvnitř přihrádky. */
export function shelfZ(c: Cabinet, boardId: string, z: number, free: boolean): number | null {
  const b = c.boards.find((x) => x.id === boardId);
  const k = b && boardBox(b);
  const m = /^shelf:([^:]+):/.exec(b?.gen ?? '');
  const path = m ? (m[1] === 'r' ? [] : (m[1] as string).split('.').map(Number)) : null;
  const r = path && nodeRect(c, path);
  if (!k || !r) return null;
  const v = free ? Math.round(z) : r.z0 + snap(z - r.z0, SYSTEM_32);
  return Math.min(Math.max(v, r.z0), r.z1 - k.dz);
}
