// Rozsah společného dílu (A5c, akceptační list 7, Rozhodl Code A5c-3): kusy řady sestavy od – do a jejich
// obálka v soustavě sestavy (osa x po čele prvního člena, y dozadu, z od podlaží). Z obálky počítá
// shared-boards.ts dílce: délka dílu = šířka rozsahu + odsazení začátku a konce.
import { boardBox, cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { isLegs, legsOf } from '../cabinet/legs.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { assemblyMembers, cabinetHeights, orderedMembers } from './members.ts';
import type { FurnitureAssembly, SharedBinding, SharedRow } from './types.ts';

const ROW = 300;

/** Obálka kusů v soustavě sestavy; z od podlaží. */
export interface SharedBox {
  readonly x0: number;
  readonly x1: number;
  /** Líc čel (nejpřednější dílec). */
  readonly y0: number;
  /** Líc korpusů (bez dvířek) – od něj se zapouští sokl. */
  readonly yc: number;
  readonly y1: number;
  /** Líc vlastního soklu kusů (zapuštěný = líc korpusu, předsazený = líc čel, na nožkách 50 za lícem čel) –
   *  výchozí poloha společného soklu; kus bez soklu (Infinity) o ní nerozhoduje. */
  readonly yp: number;
  readonly z0: number;
  readonly z1: number;
  /** Nejvyšší spodek korpusu nad podlahou (nožky nebo vlastní sokl kusu). */
  readonly gap: number;
}

/** Soustava sestavy: soustava prvního člena (Rozhodl Code A5-2). */
export function assemblyAxis(m: Model, a: FurnitureAssembly): CabinetFrame | null {
  const first = assemblyMembers(m, a)[0];
  return first ? cabinetFrame(m, first) : null;
}

const rowOf = (m: Model, c: Cabinet) => Math.round(cabinetHeights(m, c).z0 / ROW);

/** Kusy řady v pořadí zleva doprava. */
export function rowMembers(m: Model, a: FurnitureAssembly, row: SharedRow): Cabinet[] {
  const all = orderedMembers(m, a);
  if (row === 'all' || !all.length) return all;
  const rows = all.map((c) => rowOf(m, c));
  const pick = row === 'lower' ? Math.min(...rows) : Math.max(...rows);
  return all.filter((_, i) => rows[i] === pick);
}

/** Kusy pod dílem: řada od – do (chybí = od prvního / do posledního; obráceně zadané se srovná). */
export function rangeMembers(m: Model, a: FurnitureAssembly, s: SharedBinding): Cabinet[] {
  const row = rowMembers(m, a, s.row);
  const xs = row.map((c) => c.id);
  const i = s.from ? xs.indexOf(s.from) : 0;
  const j = s.to ? xs.indexOf(s.to) : xs.length - 1;
  const [lo, hi] = [i < 0 ? 0 : i, j < 0 ? xs.length - 1 : j].sort((p, q) => p - q);
  return row.slice(lo, (hi ?? 0) + 1);
}

/** Líc vlastního soklu kusu v soustavě sestavy (navrh-nozky S6). */
function ownPlinth(c: Cabinet, yFront: number, yCorpus: number): number {
  if (c.corpus?.plinth === 0) return Infinity;
  if (isLegs(c.corpus)) return yFront + legsOf(c.corpus).setback;
  return c.corpus?.plinthStyle === 'flush' ? yFront : yCorpus;
}

/** Obálka jedné skříně v soustavě sestavy. */
export function memberBox(m: Model, axis: CabinetFrame, c: Cabinet): SharedBox {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const pts = [
    [k.x, k.y],
    [k.x + k.dx, k.y],
    [k.x + k.dx, k.y + k.dy],
    [k.x, k.y + k.dy],
  ].map(([x, y]) => toLocal(axis, toPlan(f, x as number, y as number)));
  const carcass = c.boards.filter((b) => b.role === 'carcass').map(boardBox);
  const yc = carcass.length ? Math.min(...carcass.map((b) => b.y)) : k.y;
  const zc = carcass.length ? Math.min(...carcass.map((b) => b.z)) : k.z;
  const z0 = c.elevation + k.z;
  const yFront = Math.min(...pts.map((p) => p.y));
  const yCorpus = toLocal(axis, toPlan(f, k.x, yc)).y;
  return {
    x0: Math.min(...pts.map((p) => p.x)),
    x1: Math.max(...pts.map((p) => p.x)),
    y0: yFront,
    yc: yCorpus,
    y1: Math.max(...pts.map((p) => p.y)),
    yp: ownPlinth(c, yFront, yCorpus),
    z0,
    z1: z0 + k.dz,
    gap: c.elevation + Math.max(zc, c.corpus?.plinth ?? 0),
  };
}

/** Obálka kusů rozsahu; žádný kus = null. */
export function rangeBox(m: Model, axis: CabinetFrame, cabs: readonly Cabinet[]): SharedBox | null {
  if (!cabs.length) return null;
  const bs = cabs.map((c) => memberBox(m, axis, c));
  const lo = (f: (b: SharedBox) => number) => Math.min(...bs.map(f));
  const hi = (f: (b: SharedBox) => number) => Math.max(...bs.map(f));
  const yp = lo((b) => b.yp);
  return {
    x0: lo((b) => b.x0),
    x1: hi((b) => b.x1),
    y0: lo((b) => b.y0),
    yc: lo((b) => b.yc),
    y1: hi((b) => b.y1),
    yp: Number.isFinite(yp) ? yp : lo((b) => b.yc),
    z0: lo((b) => b.z0),
    z1: hi((b) => b.z1),
    gap: hi((b) => b.gap),
  };
}
