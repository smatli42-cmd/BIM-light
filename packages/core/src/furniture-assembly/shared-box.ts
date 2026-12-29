// Obálka kusu a řady kusů pro společné díly (A5c, Rozhodl Code A5c-3) v dané soustavě (x po čele, y dozadu,
// z od podlaží): líc čel, korpusů a vlastního soklu, spodek korpusu. Osy soustavy a kusu jsou rovnoběžné.
import { boardBox, cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { bayFace } from '../cabinet/bay.ts';
import { isLegs, legsOf } from '../cabinet/legs.ts';
import { guideReach } from '../cabinet/under-inset.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';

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
  /** Zadní kraj vodítka dveří před korpusem pod dnem – společný sokl stojí až za ním; bez vodítka −Infinity. */
  readonly yg: number;
  readonly z0: number;
  readonly z1: number;
  /** Nejvyšší spodek korpusu nad podlahou (nožky nebo vlastní sokl kusu). */
  readonly gap: number;
}

/** Líc vlastního soklu kusu v soustavě sestavy (navrh-nozky S6). */
function ownPlinth(c: Cabinet, yFront: number, yCorpus: number): number {
  if (c.corpus?.plinth === 0) return Infinity;
  if (isLegs(c.corpus)) return yFront + legsOf(c.corpus).setback;
  return c.corpus?.plinthStyle === 'flush' ? yFront : yCorpus;
}

/** Zadní kraj vodítka posuvných dveří; kus otočený zády k líci sestavy sokl vpředu neposouvá. */
function guideBack(m: Model, axis: CabinetFrame, c: Cabinet, yc: number, yCorpus: number): number {
  const reach = guideReach(c);
  if (!reach) return -Infinity;
  const y = toLocal(axis, toPlan(cabinetFrame(m, c), 0, yc + reach)).y;
  return y > yCorpus ? y : -Infinity;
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
  // Bok zkrácený nad vratku (plinth-cut.ts) výšku soklu neurčuje, strop skříňky bez boků a dna také ne.
  const zs = c.boards
    .filter((b) => b.role === 'carcass' && !(c.corpus && b.gen === 'top'))
    .map((b) => b.floorZ ?? b.z);
  const yc = carcass.length ? Math.min(...carcass.map((b) => b.y)) : c.corpus?.bay ? bayFace(c) : k.y;
  const zc = zs.length ? Math.min(...zs) : k.z;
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
    yg: guideBack(m, axis, c, yc, yCorpus),
    z0,
    z1: z0 + k.dz,
    gap: c.elevation + Math.max(zs.length || !c.corpus ? zc : 0, c.corpus?.plinth ?? 0),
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
    yg: hi((b) => b.yg),
    z0: lo((b) => b.z0),
    z1: hi((b) => b.z1),
    gap: hi((b) => b.gap),
  };
}
