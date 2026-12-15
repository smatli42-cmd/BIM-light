// Tah hrany vybraného dílce v pohledech editoru atypu (navrh-atyp-nabytek-2 3.5, A1b; standard-rucni-kresleni
// RK2): úchopy na středech hran v rovině desky, tah mění jen tu hranu (základ 25). Přichycení k lícům
// ostatních dílců (značka „líc“), jinak po 1 mm; popisek ukazuje délku dílce. Jádro počítá, zápis dělá
// příkaz cabinet.setBoardEdge (rozhraní sloučí tah do jednoho kroku Zpět).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boxRange, edgeValue, VIEW_AXES, type BoxEdge, type LocalAxis } from './dim-anchors.ts';
import { NORMAL_AXIS } from './face-tool.ts';
import { boardBox, cabinetBox } from './frame.ts';
import type { Cabinet, CabinetDimView } from './types.ts';
import { viewMap } from './user-dims.ts';

export interface EdgeGrip {
  readonly edge: BoxEdge;
  /** Střed hrany v kresbě pohledu. */
  readonly at: Vec2;
  /** Osa kresby, po které úchop jde (x vodorovně, y svisle). */
  readonly axis: 'x' | 'y';
}

/** Úchopy hran dílce v pohledu (jen rozměry v rovině desky – tloušťka se mění v info boxu). */
export function edgeGrips(m: Model, c: Cabinet, view: CabinetDimView, boardId: string): EdgeGrip[] {
  const b = c.boards.find((x) => x.id === boardId);
  if (!b) return [];
  const k = boardBox(b);
  const map = viewMap(m, c, view);
  const axes = VIEW_AXES[view];
  const mid = (a: LocalAxis) => (boxRange(k, a)[0] + boxRange(k, a)[1]) / 2;
  return axes.flatMap((a, i) => {
    if (a === NORMAL_AXIS[b.orientation]) return [];
    const other = axes[1 - i] as LocalAxis;
    return (['0', '1'] as const).map((e) => {
      const edge = `${a}${e}` as BoxEdge;
      const v = edgeValue(k, edge);
      const at = map.to(i === 0 ? { x: v, y: mid(other) } : { x: mid(other), y: v });
      return { edge, at, axis: i === 0 ? ('x' as const) : ('y' as const) };
    });
  });
}

export interface EdgeDragStep {
  readonly command: { readonly name: string; readonly params: Record<string, unknown> } | null;
  readonly at: Vec2;
  readonly label: string | null;
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

/** Krok tahu hrany: `w0` stisk, `w` kurzor (kresba pohledu), tol v mm; free = bez přichycení (Alt). */
export function edgeDragStep(
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  boardId: string,
  edge: BoxEdge,
  w0: Vec2,
  w: Vec2,
  free: boolean,
  tol: number,
): EdgeDragStep {
  const b = c.boards.find((x) => x.id === boardId);
  if (!b) return { command: null, at: w, label: null, guides: [] };
  const map = viewMap(m, c, view);
  const axes = VIEW_AXES[view];
  const a = edge[0] as LocalAxis;
  const h = a === axes[0];
  const [q0, q] = [map.from(w0), map.from(w)];
  const k = boardBox(b);
  const raw = edgeValue(k, edge) + (h ? q.x - q0.x : q.y - q0.y);
  let best: number | null = null;
  let dist = tol;
  if (!free)
    for (const o of c.boards)
      for (const f of o.id === b.id ? [] : boxRange(boardBox(o), a))
        if (Math.abs(f - raw) <= dist) [best, dist] = [f, Math.abs(f - raw)];
  const value = best === null ? Math.round(raw) : Math.round(best * 10) / 10;
  const label = best === null ? null : 'líc';
  const [lo, hi] = boxRange(k, a);
  const len = Math.round(edge[1] === '0' ? hi - value : value - lo);
  const all = cabinetBox(c);
  const [c0, c1] = boxRange(all, h ? axes[1] : axes[0]);
  const line = h
    ? [map.to({ x: value, y: c0 - 100 }), map.to({ x: value, y: c1 + 100 })]
    : [map.to({ x: c0 - 100, y: value }), map.to({ x: c1 + 100, y: value })];
  return {
    command: { name: 'cabinet.setBoardEdge', params: { cabinetId: c.id, boardId, edge, value } },
    at: map.to(h ? { x: value, y: q.y } : { x: q.x, y: value }),
    label: `${label ? `${label} · ` : ''}délka ${len}`,
    guides: [line as [Vec2, Vec2]],
  };
}
