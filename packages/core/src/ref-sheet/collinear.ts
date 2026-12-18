// Souosé úsečky do jedné (navrh-pdf-podklad 4.3 krok 2): úsečky stejného vzhledu na jedné přímce, které se
// překrývají nebo dotýkají, se sloučí. Řady (úseky jedné přímky) dostane další krok – přerušované čáry.
import type { Vec2 } from '../geometry/vec.ts';
import { styleKey } from './prims.ts';
import type { RefStyle } from './types.ts';

export interface LinePrim {
  readonly s: RefStyle;
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Úsek přímky řady: parametry od–do podél směru. */
export interface RowPiece {
  readonly t0: number;
  readonly t1: number;
}

/** Úsečky stejného vzhledu na jedné přímce, seřazené podél směru, už sloučené. */
export interface Row {
  readonly s: RefStyle;
  readonly base: Vec2;
  readonly d: Vec2;
  readonly pieces: RowPiece[];
}

const ANGLE_STEP = 1e-3;

/** Směr úsečky jednoznačně (doprava, svislá nahoru) a vzdálenost přímky od počátku. */
function lineKey(l: LinePrim, tol: number) {
  const L = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
  let d = { x: (l.b.x - l.a.x) / L, y: (l.b.y - l.a.y) / L };
  if (d.x < -1e-9 || (Math.abs(d.x) <= 1e-9 && d.y < 0)) d = { x: -d.x, y: -d.y };
  const n = { x: -d.y, y: d.x };
  const off = n.x * l.a.x + n.y * l.a.y;
  const key = `${styleKey(l.s)}#${Math.round(Math.atan2(d.y, d.x) / ANGLE_STEP)}#${Math.round(off / tol)}`;
  return { key, d, off };
}

/** Sloučí překrývající se nebo dotýkající se úseky (mezera ≤ tol). */
function mergePieces(pieces: RowPiece[], tol: number): RowPiece[] {
  const sorted = [...pieces].sort((p, q) => p.t0 - q.t0);
  const out: RowPiece[] = [];
  for (const p of sorted) {
    const last = out[out.length - 1];
    if (last && p.t0 <= last.t1 + tol) out[out.length - 1] = { t0: last.t0, t1: Math.max(last.t1, p.t1) };
    else out.push(p);
  }
  return out;
}

/** Roztřídí úsečky do řad podle přímky a vzhledu a úseky každé řady sloučí. */
export function collinearRows(lines: readonly LinePrim[], tol: number): { rows: Row[]; merged: number } {
  const groups = new Map<string, { s: RefStyle; d: Vec2; offs: number[]; pieces: RowPiece[] }>();
  for (const l of lines) {
    const { key, d, off } = lineKey(l, tol);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { s: l.s, d, offs: [], pieces: [] }));
    const ta = g.d.x * l.a.x + g.d.y * l.a.y;
    const tb = g.d.x * l.b.x + g.d.y * l.b.y;
    g.offs.push(off);
    g.pieces.push({ t0: Math.min(ta, tb), t1: Math.max(ta, tb) });
  }
  const rows: Row[] = [];
  let count = 0;
  for (const g of groups.values()) {
    const off = g.offs.reduce((x, y) => x + y, 0) / g.offs.length;
    const pieces = mergePieces(g.pieces, tol);
    count += pieces.length;
    rows.push({ s: g.s, base: { x: -g.d.y * off, y: g.d.x * off }, d: g.d, pieces });
  }
  return { rows, merged: lines.length - count };
}

/** Bod řady v parametru t. */
export const rowPoint = (r: Row, t: number): Vec2 => ({ x: r.base.x + r.d.x * t, y: r.base.y + r.d.y * t });
