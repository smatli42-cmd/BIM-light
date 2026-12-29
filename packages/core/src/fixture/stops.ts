// Dorazy míry na osu: od čeho se vlevo a vpravo měří (nejbližší roh, konec zdi, osa souseda nebo jeho hrana). Přepsaná
// míra posune předmět, doraz stojí.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isWallFront } from '../wall-front/place.ts';
import { findWall } from '../wall/queries.ts';
import { hasScreen } from './kind.ts';
import type { Neighbour } from './neighbours.ts';
import type { FaceRun, RunEnd } from './run.ts';

export type StopKind = 'corner' | 'end' | 'axis' | 'edge';
export type AxisSide = 'left' | 'right';

export interface AxisStop {
  readonly side: AxisSide;
  readonly t: number;
  readonly kind: StopKind;
  /** Stěna, předmět nebo skříň, od které se měří. */
  readonly id: Id;
}

export interface AxisStops {
  readonly left: AxisStop;
  readonly right: AxisStop;
}

const fromEnd = (side: AxisSide, e: RunEnd): AxisStop => ({ side, t: e.t, kind: e.kind, id: e.wallId });

/** Osy blíž než tolik jsou na sobě – od takového souseda se neměří (mm). */
const SAME = 0.5;

/** Doraz od souseda na straně `side`. */
export function stopOf(n: Neighbour, side: AxisSide): AxisStop {
  if (n.axis !== undefined) {
    const t = n.axes?.[side === 'left' ? 1 : 0] ?? n.axis;
    return { side, t, kind: 'axis', id: n.id };
  }
  return { side, t: side === 'left' ? n.hi : n.lo, kind: 'edge', id: n.id };
}

/** Nejbližší dorazy kolem osy `t` v úseku stěny; kus od kolmé stěny, který do pásu jen zasahuje, dorazem není. */
export function axisStops(run: FaceRun, near: readonly Neighbour[], t: number): AxisStops {
  const from = near.filter((n) => !n.aside);
  const all = (side: AxisSide) => from.map((n) => stopOf(n, side));
  const left = all('left').filter((s) => s.t < t - SAME && s.t > run.left.t);
  const right = all('right').filter((s) => s.t > t + SAME && s.t < run.right.t);
  return {
    left: left.sort((a, b) => b.t - a.t)[0] ?? fromEnd('left', run.left),
    right: right.sort((a, b) => a.t - b.t)[0] ?? fromEnd('right', run.right),
  };
}

export const axisValue = (s: AxisStop, t: number): number => Math.abs(t - s.t);

/** Od čeho se měří, slovy do panelu: „rohu vlevo“, „konce zdi vpravo“, „kraje předstěny vlevo“, „WC1“. */
export function stopName(m: Model, s: AxisStop): string {
  const side = s.side === 'left' ? 'vlevo' : 'vpravo';
  if (s.kind === 'corner') return `rohu ${side}`;
  if (s.kind === 'end') return `${isWallFront(findWall(m, s.id)) ? 'kraje předstěny' : 'konce zdi'} ${side}`;
  const [c, it] = [m.cabinets?.[s.id], m.items?.[s.id]];
  if (s.kind === 'edge' && it && hasScreen(m, it)) return 'zástěny';
  const type = m.itemTypes?.[it?.typeId ?? ''];
  const name = c ? c.mark || c.name : type?.mark || type?.name || 'souseda';
  return s.kind === 'edge' ? `kraje ${name}` : name;
}
