// Nožky na straně, kolem které jde společný sokl (navrh-nozky S8, S12): na volném konci řady a za zády
// ostrůvku uhnou dovnitř tak, aby kraj nožky byl 20 mm za lícem lišty. Odstup se počítá z dílců společného
// soklu, nikde se neukládá – když lišta u boku zmizí, nožky se vrátí na své odsazení.
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { boardBox, cabinetFrame, toLocal, toPlan, type LocalBox } from './frame.ts';
import { isLegs, legsAt, legsOf, LEG_CLEARANCE, type CabinetLegs, type LegClear } from './legs.ts';
import type { Board, Cabinet } from './types.ts';

/** Lišta, která jde kolem boku, sahá podél něj aspoň takhle daleko (v rohu ho kolmá lišta jen protne). */
const ALONG = 100;

/** Dílec společného soklu v soustavě skříně (osy jsou rovnoběžné). */
function localBox(m: Model, part: Cabinet, b: Board, c: Cabinet): LocalBox {
  const k = boardBox(b);
  const [from, to] = [cabinetFrame(m, part), cabinetFrame(m, c)];
  const p = toLocal(to, toPlan(from, k.x, k.y));
  const q = toLocal(to, toPlan(from, k.x + k.dx, k.y + k.dy));
  const [x, y] = [Math.min(p.x, q.x), Math.min(p.y, q.y)];
  return { ...k, x, y, dx: Math.abs(p.x - q.x), dy: Math.abs(p.y - q.y) };
}

function clearOf(m: Model, c: Cabinet, rails: readonly Cabinet[]): LegClear {
  const k = c.corpus;
  if (!isLegs(k)) return {};
  const need = LEG_CLEARANCE + legsOf(k).diameter / 2;
  const out: { left?: number; right?: number; rear?: number } = {};
  const put = (key: keyof LegClear, d: number) => {
    if (d > -1) out[key] = Math.max(out[key] ?? 0, d + need);
  };
  const over = (a: number, d: number, size: number) => Math.min(a + d, size) - Math.max(a, 0);
  for (const part of rails)
    for (const b of part.boards) {
      if (b.role !== 'plinth' || b.orientation === 'flat') continue;
      const r = localBox(m, part, b, c);
      const [inX, inY] = [over(r.x, r.dx, k.width), over(r.y, r.dy, k.depth)];
      if (inX <= 0 || inY <= 0) continue;
      if (r.dy > r.dx && inY > ALONG) {
        if (r.x + r.dx / 2 < k.width / 2) put('left', r.x);
        else put('right', k.width - r.x - r.dx);
      } else if (r.dx > r.dy && inX > ALONG && r.y > k.depth / 2) put('rear', k.depth - r.y - r.dy);
    }
  return out;
}

const clears = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, LegClear> => {
    const parts = Object.values(m.cabinets ?? {}).filter((c) => c.shared?.kind === 'plinth');
    const out = new Map<Id, LegClear>();
    for (const a of new Set(parts.map((p) => p.shared?.assemblyId ?? '')))
      for (const id of m.furnitureAssemblies?.[a]?.memberIds ?? []) {
        const c = m.cabinets[id];
        const own = parts.filter((p) => p.shared?.assemblyId === a);
        if (c?.plinthShared) out.set(id, clearOf(m, c, own));
      }
    return out;
  },
);

/** Nejmenší odsazení os nožek na stranách, kde jde společný sokl kolem skříně. */
export const legClear = (m: Model, c: Cabinet): LegClear => clears(m).get(c.id) ?? {};

/** Nožky skříně na jejích místech v modelu; null = skříň na nožkách nestojí. */
export const cabinetLegs = (m: Model, c: Cabinet): CabinetLegs | null => legsAt(c, legClear(m, c));
