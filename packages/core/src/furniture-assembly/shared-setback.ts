// Zapuštění soklu tahem (připomínka uživatele k A5d: „sokl je zasunutý pod skříní a nejde napozicovat“):
// úchop na čele soklu v půdorysu jde jen dozadu / dopředu; čelo se přichytí k líci korpusů (zapuštění 0)
// a k líci čel (sokl zarovnaný s dvířky), jinak jde po 10 mm. Zadané číslo = zapuštění. Výsledek je jeden
// příkaz assembly.updateSharedPart { overhang }. Soustava sestavy: x po ose, y dozadu (Rozhodl Code A5-2).
import { toPlan } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { plinthOverhang } from './shared-params.ts';
import { quarterTurn } from './row-sides.ts';
import type { SharedBox } from './shared-box.ts';
import { axisRects } from './shared-end-frame.ts';
import { assemblyAxis, partRows } from './shared-range.ts';

/** Nejmenší hloubka soklu za čelem až k zádům kusů (mm). */
const MIN_BEHIND = 50;
const STEP = 10;

export interface PlinthSetbackGrip {
  /** Střed čela soklu po ose a jeho poloha dozadu (soustava sestavy). */
  readonly x: number;
  readonly y: number;
  /** Rozsah čelních desek po ose. */
  readonly x0: number;
  readonly x1: number;
  /** Bod úchopu v půdorysu. */
  readonly at: Vec2;
}

export interface PlinthSetbackDrag {
  readonly params: { readonly id: Id; readonly overhang: number };
  /** Nová poloha čela soklu dozadu a zapuštění za líc korpusů. */
  readonly y: number;
  readonly overhang: number;
  readonly snap: { readonly y: number; readonly label: string } | null;
  readonly error: string | null;
}

/** Sokl a jeho řada po ose sestavy (na kolmém rameni se zapuštění netáhne, číslo platí pro celý sokl). */
function plinthOf(m: Model, id: Id) {
  const c = m.cabinets?.[id];
  const s = c?.shared;
  if (!c || !s || s.kind !== 'plinth') return null;
  const a = m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  const rows = a && partRows(m, a, s);
  if (!axis || !rows || quarterTurn(axis, rows.frame) !== 0) return null;
  const row = rows.rows.find((r) => r.turn === 0);
  return row ? { c, s, axis, b: row.box } : null;
}

/** Úchop zapuštění na čele soklu; jiný díl než sokl (nebo sokl bez řady po ose sestavy) žádný nemá. */
export function plinthSetbackGrip(m: Model, id: Id): PlinthSetbackGrip | null {
  const p = plinthOf(m, id);
  if (!p) return null;
  const y = p.b.yc + plinthOverhang(p.s, p.b);
  const fronts = axisRects(m, p.axis, p.c).filter((r) => Math.abs(r.y0 - y) < 1 && r.x1 - r.x0 > r.y1 - r.y0);
  const x0 = Math.min(p.b.x1, ...fronts.map((r) => r.x0));
  const x1 = Math.max(p.b.x0, ...fronts.map((r) => r.x1));
  const [a, b] = fronts.length ? [x0, x1] : [p.b.x0, p.b.x1];
  const x = (a + b) / 2;
  return { x, y, x0: a, x1: b, at: toPlan(p.axis, x, y) };
}

/** Lišta na nožkách: 50 mm za lícem čel (navrh-nozky S2), jen když tam sokl kusů opravdu je. */
const snaps = (b: SharedBox) => allSnaps(b).filter((q) => q.y >= b.yg);
const allSnaps = (b: SharedBox) => [
  ...(Number.isFinite(b.yg) ? [{ y: b.yg, label: 'za vodítkem dveří' }] : []),
  ...(b.yp > b.y0 + 0.5 && Math.abs(b.yp - b.yc) > 0.5
    ? [{ y: b.yp, label: `${Math.round(b.yp - b.y0)} mm za lícem čel` }]
    : []),
  { y: b.yc, label: 'líc korpusu' },
  { y: b.y0, label: 'líc čel' },
];

/** Čelo soklu tažené na polohu `y` (dozadu), nebo zadané zapuštění `exact`. */
export function dragPlinthSetback(
  m: Model,
  id: Id,
  y: number,
  o: { readonly tol: number; readonly free?: boolean; readonly exact?: number },
): PlinthSetbackDrag | null {
  const p = plinthOf(m, id);
  if (!p) return null;
  const hit = o.exact === undefined && !o.free ? snaps(p.b).find((q) => Math.abs(q.y - y) <= o.tol) : null;
  const raw = o.exact ?? (hit ? hit.y : y) - p.b.yc;
  const set = hit || o.free || o.exact !== undefined ? Math.round(raw) : Math.round(raw / STEP) * STEP;
  // Před vodítko dveří před korpusem čelo soklu nejde.
  const overhang = Math.max(set, Math.ceil(p.b.yg - p.b.yc));
  const at = p.b.yc + overhang;
  const error =
    p.b.y1 - at < MIN_BEHIND
      ? `Sokl by byl hlouběji než ${MIN_BEHIND} mm před zády kusů – nezapíše se.`
      : null;
  return { params: { id, overhang }, y: at, overhang, snap: hit ?? null, error };
}
