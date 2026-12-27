// LED pásek jen v jedné přihrádce (průchod nábytkem 2026-12-27): deska přes víc přihrádek (strop, dno, průběžný bok) se
// v ose délky dělí deskami, které na ni na straně pásku dosedají. Pásek drží bod uvnitř své přihrádky (`x`, na boku `z`),
// bez něj vede po celé desce. Formát dat se nemění, obě pole kování už má.
import { fittingSide } from './fitting-side.ts';
import type { CabinetFitting } from './fittings.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Board, Cabinet } from './types.ts';
import type { UpholsterySide } from './upholstery-types.ts';
import type { GridPath } from '../panel-grid/types.ts';

export type BayAxis = 'x' | 'z';
/** Úsek desky mezi sousedními přepážkami (mm v soustavě skříně). */
export type Bay = readonly [from: number, to: number];
type LedAt = Pick<CabinetFitting, 'side' | 'x' | 'z'>;

const TOUCH = 1.5;
/** Přepážku nedělá police, která se dá přestavit, ani části zásuvek. */
const MOVABLE: ReadonlySet<Board['role']> = new Set(['shelfAdjustable', 'drawerBox', 'drawerFront', 'door']);
const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;
const OUT = { left: 'x', right: 'x', front: 'y', back: 'y', top: 'z', bottom: 'z' } as const;
const LOW: ReadonlySet<UpholsterySide> = new Set(['left', 'front', 'bottom']);

/** Osy, ve kterých se deska dělí: police a dno na šířku, bok na výšku, záda obojí. */
export const bayAxes = (b: Pick<Board, 'orientation'>): readonly BayAxis[] =>
  b.orientation === 'flat' ? ['x'] : b.orientation === 'side' ? ['z'] : ['x', 'z'];

const meets = (a: LocalBox, b: LocalBox, k: 'x' | 'y' | 'z') =>
  a[k] < b[k] + b[SIZE[k]] - TOUCH && b[k] < a[k] + a[SIZE[k]] - TOUCH;

/** Přihrádky podél desky na straně `side`; jediný úsek = deska dělená není. */
export function boardBays(c: Cabinet, b: Board, side: UpholsterySide, axis: BayAxis): readonly Bay[] {
  const k = boardBox(b);
  const out = OUT[side];
  const face = LOW.has(side) ? k[out] : k[out] + k[SIZE[out]];
  const walls = c.boards
    .filter((o) => o.id !== b.id && !MOVABLE.has(o.role))
    .filter((o) => o.orientation === (axis === 'x' ? 'side' : 'flat'))
    .map(boardBox)
    .filter((o) => {
      const near = LOW.has(side) ? o[out] + o[SIZE[out]] : o[out];
      return (
        Math.abs(near - face) < TOUCH && (['x', 'y', 'z'] as const).every((a) => a === out || meets(o, k, a))
      );
    })
    .map((o): Bay => [o[axis], o[axis] + o[SIZE[axis]]])
    .sort((p, q) => p[0] - q[0]);
  const bays: Bay[] = [];
  let from = k[axis];
  for (const [lo, hi] of walls) {
    if (lo - from > TOUCH) bays.push([from, lo]);
    from = Math.max(from, hi);
  }
  const end = k[axis] + k[SIZE[axis]];
  if (end - from > TOUCH) bays.push([from, end]);
  return bays;
}

/** Pořadí úseku s bodem `at`; přesně na přepážce platí ten před ní, mimo desku −1. */
export const bayIndex = (bays: readonly Bay[], at: number): number => {
  const first = bays[0]?.[0] ?? 0;
  if (at < first - TOUCH || at > (bays.at(-1)?.[1] ?? 0) + TOUCH) return -1;
  return Math.max(0, bays.filter(([from]) => from <= at).length - 1);
};
export const bayMiddle = ([from, to]: Bay) => Math.round((from + to) / 2);

/** Kvádr desky zúžený na přihrádku pásku; bez zadaného bodu celá deska. */
export function ledHostBox(c: Cabinet, b: Board, f: LedAt): LocalBox {
  const side = fittingSide(c, b, { ...f, kind: 'led' }) ?? 'bottom';
  let k = boardBox(b);
  for (const axis of bayAxes(b)) {
    const at = f[axis];
    if (at === undefined) continue;
    const bays = boardBays(c, b, side, axis);
    const bay = bays[bayIndex(bays, at)];
    if (bay) k = { ...k, [axis]: bay[0], [SIZE[axis]]: bay[1] - bay[0] };
  }
  return k;
}

/** Bod přihrádky, do které míří `at`; deska z jediného úseku bod nepotřebuje (pásek pak roste s ní). */
export function bayPoint(c: Cabinet, b: Board, side: UpholsterySide, at: Partial<Record<BayAxis, number>>) {
  const out: { x?: number; z?: number } = {};
  for (const axis of bayAxes(b)) {
    const v = at[axis];
    if (v === undefined) continue;
    const bays = boardBays(c, b, side, axis);
    const bay = bays.length > 1 ? bays[bayIndex(bays, v)] : undefined;
    if (bay) out[axis] = bayMiddle(bay);
  }
  return out;
}

/** Vodorovná deska, pod kterou bod čela (x, z) leží: strop přihrádky nebo police nad ním. */
export function boardAbove(c: Cabinet, x: number, z: number): Board | undefined {
  const over = c.boards.filter((b) => {
    const k = boardBox(b);
    return b.orientation === 'flat' && b.role !== 'drawerBox' && k.z > z && k.x <= x && k.x + k.dx >= x;
  });
  return over.sort((a, b) => a.z - b.z)[0];
}

/** Kam přijde pásek vybrané přihrádky: pod její horní desku, jen mezi její boky. */
export function ledInSpace(c: Cabinet, path: GridPath): { host: string; x?: number; z?: number } | null {
  const rect = laidSpaces(c).spaces.find((s) => s.path.join() === path.join())?.rect;
  if (!rect) return null;
  const x = (rect.x0 + rect.x1) / 2;
  const host = boardAbove(c, x, rect.z1 - TOUCH);
  return host ? { host: host.id, ...bayPoint(c, host, 'bottom', { x }) } : null;
}

/** Vede už na téže straně desky ve stejné přihrádce jiný pásek? */
export function hasLed(c: Cabinet, f: LedAt & { readonly host: string }): boolean {
  const b = c.boards.find((x) => x.id === f.host);
  if (!b) return false;
  const place = (q: LedAt) => {
    const k = ledHostBox(c, b, q);
    return [fittingSide(c, b, { ...q, kind: 'led' }), k.x, k.z, k.dx, k.dz].join();
  };
  return (c.fittings ?? []).some((q) => q.kind === 'led' && q.host === f.host && place(q) === place(f));
}

/** Po přestavbě skříně zůstane pásek ve své přihrádce: stejné pořadí, jinak ta, která jí nejvíc odpovídá. */
export function withLedBays(prev: Cabinet, next: Cabinet): Cabinet {
  const own = next.fittings?.some((f) => f.kind === 'led' && (f.x !== undefined || f.z !== undefined));
  if (!own) return next;
  const moved = (f: CabinetFitting): CabinetFitting => {
    const [b0, b1] = [prev, next].map((c) => c.boards.find((b) => b.id === f.host));
    const side = f.kind === 'led' && b0 && fittingSide(prev, b0, f);
    if (!side || !b0 || !b1) return f;
    const at = { x: f.x, z: f.z };
    for (const axis of bayAxes(b1)) {
      const v = at[axis];
      if (v === undefined) continue;
      const [was, now] = [boardBays(prev, b0, side, axis), boardBays(next, b1, side, axis)];
      const i = bayIndex(was, v);
      const old = was[i];
      if (!old) continue;
      const share = ([a, e]: Bay) => Math.min(e, old[1]) - Math.max(a, old[0]);
      const best = now.reduce((p, q) => (share(q) > share(p) + TOUCH ? q : p), now[0] as Bay);
      const bay = was.length === now.length ? now[i] : best;
      if (bay) at[axis] = bayMiddle(bay);
    }
    const { x: _x, z: _z, ...rest } = f;
    return { ...rest, ...(at.x !== undefined && { x: at.x }), ...(at.z !== undefined && { z: at.z }) };
  };
  return { ...next, fittings: next.fittings?.map(moved) ?? [] };
}
