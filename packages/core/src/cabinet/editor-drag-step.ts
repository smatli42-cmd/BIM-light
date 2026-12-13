// Jeden krok tahu v pohledu editoru na čelo pro společnou službu tahu (standard-rucni-kresleni RK2): z posunu
// myši spočítá příkaz (cabinet.setBoard / setSpaceSize), bod přichycení s popiskem a vodítko přes skříň.
// Přichycení dál podle editor-drag.ts (líc desky, polovina páru, systém 32); free = bez přichycení po 1 mm.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { barSize, boardDragPos, shelfZ, type EditorDragTarget } from './editor-drag.ts';
import { boardBox, cabinetBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

export interface EditorDragStep {
  readonly command: { readonly name: string; readonly params: Record<string, unknown> } | null;
  /** Bod přichycení v kresbě pohledu (mm). */
  readonly at: Vec2;
  readonly label: string | null;
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

type Line = { axis: 'x' | 'z'; at: number };

function boardStep(
  c: Cabinet,
  t: Extract<EditorDragTarget, { kind: 'board' }>,
  d: number,
  free: boolean,
  tol: number,
) {
  const b = c.boards.find((x) => x.id === t.boardId);
  const pos = boardDragPos(c, t, d, free, tol);
  if (!b || pos === null) return null;
  const k = boardBox(b);
  const raw = k[t.axis] + d;
  const label = !free && Math.abs(pos - Math.round(raw)) > 0 ? 'líc desky' : null;
  return {
    params: { boardId: t.boardId, [t.axis]: pos },
    name: 'cabinet.setBoard',
    label,
    line: { axis: t.axis, at: pos },
  };
}

type Step = { name: string; params: Record<string, unknown>; label: string | null; line: Line };

/** Police: poloha police + posun myši (ne kurzor), aby zadané číslo posunulo přesně o svou délku. */
function shelfStep(c: Cabinet, boardId: string, d: number, free: boolean): Step | null {
  const sb = c.boards.find((x) => x.id === boardId);
  const z = sb ? shelfZ(c, boardId, boardBox(sb).z + d, free) : null;
  if (z === null) return null;
  const label = free ? null : 'systém 32';
  return { name: 'cabinet.setBoard', params: { boardId, z }, label, line: { axis: 'z', at: z } };
}

/** Příčka: osa příčky + posun myši; přichycení k polovině páru. */
function barStep(
  c: Cabinet,
  t: Extract<EditorDragTarget, { kind: 'bar' }>,
  d: number,
  free: boolean,
  tol: number,
) {
  const cols = t.dir === 'cols';
  const bar = laidSpaces(c).bars.find((x) => x.index === t.index && x.path.join() === t.path.join());
  if (!bar) return null;
  const pos = (cols ? (bar.rect.x0 + bar.rect.x1) / 2 : (bar.rect.z0 + bar.rect.z1) / 2) + d;
  const size = barSize(c, t, pos, free, tol);
  if (size === null) return null;
  const half = barSize(c, t, pos, false, Number.POSITIVE_INFINITY);
  const step: Step = {
    name: 'cabinet.setSpaceSize',
    params: { path: [...t.path, t.index], size },
    label: !free && size === half ? 'polovina' : null,
    line: { axis: cols ? 'x' : 'z', at: pos },
  };
  return step;
}

/** Vodítko přes skříň v místě čáry (kresba pohledu). */
function guide(c: Cabinet, map: { to(p: Vec2): Vec2 }, ln: Line): [Vec2, Vec2] {
  const k = cabinetBox(c);
  const ends =
    ln.axis === 'x'
      ? [
          { x: ln.at, y: k.z - 100 },
          { x: ln.at, y: k.z + k.dz + 100 },
        ]
      : [
          { x: k.x - 100, y: ln.at },
          { x: k.x + k.dx + 100, y: ln.at },
        ];
  return ends.map((p) => map.to(p)) as [Vec2, Vec2];
}

/** Krok tahu: `w0` = stisk, `w` = kurzor (souřadnice kresby pohledu na čelo). */
export function editorDragStep(
  m: Model,
  c: Cabinet,
  t: EditorDragTarget,
  w0: Vec2,
  w: Vec2,
  free: boolean,
  tol: number,
): EditorDragStep {
  const map = viewMap(m, c, 'front');
  const [q0, q] = [map.from(w0), map.from(w)];
  const [dx, dz] = [q.x - q0.x, q.y - q0.y];
  const out: Step | null =
    t.kind === 'board'
      ? boardStep(c, t, t.axis === 'x' ? dx : dz, free, tol)
      : t.kind === 'shelf'
        ? shelfStep(c, t.boardId, dz, free)
        : barStep(c, t, t.dir === 'cols' ? dx : dz, free, tol);
  if (!out) return { command: null, at: w, label: null, guides: [] };
  const ln = out.line;
  return {
    command: { name: out.name, params: { cabinetId: c.id, ...out.params } },
    at: map.to(ln.axis === 'x' ? { x: ln.at, y: q.y } : { x: q.x, y: ln.at }),
    label: out.label,
    guides: [guide(c, map, ln)],
  };
}
