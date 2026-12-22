// Zapuštění soklu tahem (připomínka uživatele k A5d: „sokl je zasunutý pod skříní a nejde napozicovat“):
// úchop na čele soklu v půdorysu jde jen dozadu / dopředu; čelo se přichytí k líci korpusů (zapuštění 0)
// a k líci čel (sokl zarovnaný s dvířky), jinak jde po 10 mm. Zadané číslo = zapuštění. Výsledek je jeden
// příkaz assembly.updateSharedPart { overhang }. Soustava sestavy: x po ose, y dozadu (Rozhodl Code A5-2).
import { toPlan } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { plinthOverhang } from './shared-params.ts';
import { memberBox, rangeBox, type SharedBox } from './shared-box.ts';
import { assemblyAxis, rangeMembers } from './shared-range.ts';

/** Nejmenší hloubka soklu za čelem až k zádům kusů (mm). */
const MIN_BEHIND = 50;
const STEP = 10;

export interface PlinthSetbackGrip {
  /** Střed čela soklu po ose a jeho poloha dozadu (soustava sestavy). */
  readonly x: number;
  readonly y: number;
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

function plinthOf(m: Model, id: Id) {
  const c = m.cabinets?.[id];
  const s = c?.shared;
  if (!c || !s || s.kind !== 'plinth') return null;
  const a = m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  const b = a && axis && rangeBox(m, axis, rangeMembers(m, a, s));
  return axis && b ? { c, s, axis, b } : null;
}

/** Úchop zapuštění na čele soklu; jiný díl než sokl žádný nemá. */
export function plinthSetbackGrip(m: Model, id: Id): PlinthSetbackGrip | null {
  const p = plinthOf(m, id);
  if (!p) return null;
  const box = memberBox(m, p.axis, p.c);
  const x = (box.x0 + box.x1) / 2;
  const y = p.b.yc + plinthOverhang(p.s, p.b);
  return { x, y, at: toPlan(p.axis, x, y) };
}

/** Lišta na nožkách: 50 mm za lícem čel (navrh-nozky S2), jen když tam sokl kusů opravdu je. */
const snaps = (b: SharedBox) => [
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
  const overhang = hit || o.free || o.exact !== undefined ? Math.round(raw) : Math.round(raw / STEP) * STEP;
  const at = p.b.yc + overhang;
  const error =
    p.b.y1 - at < MIN_BEHIND
      ? `Sokl by byl hlouběji než ${MIN_BEHIND} mm před zády kusů – nezapíše se.`
      : null;
  return { params: { id, overhang }, y: at, overhang, snap: hit ?? null, error };
}
