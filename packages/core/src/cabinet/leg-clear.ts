// Nožky na straně, kolem které jde společný sokl (navrh-nozky S8, S12): na volném konci řady a za zády
// ostrůvku uhnou dovnitř tak, aby kraj nožky byl 20 mm za lícem lišty. Odstup se počítá z dílců společného
// soklu, nikde se neukládá – když lišta u boku zmizí, nožky se vrátí na své odsazení.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boardBox, cabinetFrame, toLocal, toPlan, type LocalBox } from './frame.ts';
import {
  behindRail,
  isLegs,
  legsAt,
  legsOf,
  LEG_CLEARANCE,
  type CabinetLegs,
  type LegClear,
} from './legs.ts';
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
  const out: { left?: number; right?: number; rear?: number } = {};
  const { diameter } = legsOf(k);
  const put = (key: keyof LegClear, d: number, b: Board) => {
    const need = behindRail(Math.max(LEG_CLEARANCE, b.thickness), diameter);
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
        if (r.x + r.dx / 2 < k.width / 2) put('left', r.x, b);
        else put('right', k.width - r.x - r.dx, b);
      } else if (r.dx > r.dy && inX > ALONG && r.y > k.depth / 2) put('rear', k.depth - r.y - r.dy, b);
    }
  return out;
}

const NONE: LegClear = {};
const memo = new WeakMap<Model, Map<Id, LegClear>>();

/** Společné sokly sestavy, do které skříň patří. */
const railsOf = (m: Model, c: Cabinet): Cabinet[] =>
  Object.values(m.cabinets).filter(
    (x) =>
      x.shared?.kind === 'plinth' && !!m.furnitureAssemblies[x.shared.assemblyId]?.memberIds.includes(c.id),
  );

/**
 * Nejmenší odsazení os nožek na stranách, kde jde společný sokl kolem skříně. Ostatní skříně se čtou jen u té,
 * která společný sokl má – jinak by přírůstková 3D scéna počítala všechny skříně po každé změně jedné.
 */
export function legClear(m: Model, c: Cabinet): LegClear {
  if (!c.plinthShared || !isLegs(c.corpus)) return NONE;
  let byId = memo.get(m);
  if (!byId) memo.set(m, (byId = new Map()));
  let out = byId.get(c.id);
  if (!out) byId.set(c.id, (out = clearOf(m, c, railsOf(m, c))));
  return out;
}

/** Nožky skříně na jejích místech v modelu; null = skříň na nožkách nestojí. */
export const cabinetLegs = (m: Model, c: Cabinet): CabinetLegs | null => legsAt(c, legClear(m, c));
