// Řez střešním oknem po spádu – rozměry a převod: u po spádu vzhůru (0 = spodní hrana otvoru), v kolmo ven
// (0 = horní líc latí). Skladba střechy je ukázková (krytina, latě, krokev se zateplením, podhled).
import { liningOf, ROOF_RECESS, ROOF_SEAT, type RoofWindowSpec, type WindowType } from '@bim-light/core';
import { rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { Mapper } from './base.ts';
import type { ViewSize } from './elev.ts';

/** Sklon ukázkové střechy (°). */
export const SLOPE = 35;
const LAYERS = { tile: 45, batten: 40, counter: 40, rafter: 180 };

export interface RoofCut {
  readonly t: WindowType;
  readonly r: RoofWindowSpec;
  readonly m: Mapper;
  readonly s: number;
  readonly id: string;
  /** Délka otvoru v obrázku (vysoké okno je přerušené). */
  readonly len: number;
  readonly broken: boolean;
  /** Kraje střechy po spádu. */
  readonly u: P2;
  /** Horní a spodní líc krokve, vnitřní líc podhledu, vršek krytiny. */
  readonly rafter: P2;
  readonly inside: number;
  readonly tile: number;
  readonly batten: number;
  /** Rám: horní a spodní líc a hloubka pod latěmi. */
  readonly frame: P2;
  readonly seat: number;
}

export interface RoofCutOptions {
  /** Kolik střechy za otvorem (mm po spádu). */
  readonly around: number;
  /** Pevné měřítko (dlaždice). */
  readonly scale?: number;
  /** Okraje [nahoře, vpravo, dole, vlevo] v px. */
  readonly pad: readonly [number, number, number, number];
}

export const seatOf = (r: RoofWindowSpec): number =>
  (r.seat ?? ROOF_SEAT) + (r.mount === 'recessed' ? ROOF_RECESS : 0);

export function roofCut(
  t: WindowType,
  r: RoofWindowSpec,
  { w, h }: ViewSize,
  id: string,
  o: RoofCutOptions,
): RoofCut {
  const [sin, cos] = [Math.sin(rad(SLOPE)), Math.cos(rad(SLOPE))];
  const broken = t.height > 640;
  const len = broken ? 600 : t.height;
  const top = -LAYERS.batten - LAYERS.counter;
  const low = top - LAYERS.rafter;
  const inside = low - Math.max(liningOf(t).thickness, 12.5) - 30;
  const seat = seatOf(r);
  const u: P2 = [-o.around, len + o.around];
  const turn = (a: number, b: number): P2 => [a * cos - b * sin, a * sin + b * cos];
  const ends = [
    [u[0], LAYERS.tile + 60],
    [u[1], LAYERS.tile + 60],
    [u[1], inside - 20],
    [u[0], inside - 20],
  ].map((p) => turn(p[0] as number, p[1] as number));
  const [xs, ys] = [ends.map((p) => p[0]), ends.map((p) => p[1])];
  const [x0, y1] = [Math.min(...xs), Math.max(...ys)];
  const [dx, dy] = [Math.max(...xs) - x0, y1 - Math.min(...ys)];
  const [pt, pr, pb, pl] = o.pad;
  const s = o.scale ?? Math.min((w - pr - pl) / dx, (h - pt - pb) / dy);
  const ox = pl + (w - pr - pl - dx * s) / 2 - x0 * s;
  const oy = pt + (h - pt - pb - dy * s) / 2 + y1 * s;
  const m: Mapper = (a, b) => {
    const p = turn(a, b);
    return [ox + p[0] * s, oy - p[1] * s];
  };
  const face = t.frame.depth - seat;
  const frame: P2 = [face, face - t.frame.depth];
  const layers = { rafter: [top, low] as P2, inside, tile: LAYERS.tile, batten: LAYERS.batten };
  return { t, r, m, s, id, len, broken, u, ...layers, frame, seat };
}
