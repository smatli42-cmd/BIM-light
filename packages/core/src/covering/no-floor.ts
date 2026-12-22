// Kde u stěny není podlaha, není ani sokl (fronta-nalezu-2 DP-17): podél otvoru schodiště nebo šachty stěna
// pokračuje dolů, soklovou lištu tam není o co opřít. Pás soklu tam převezme úprava nad ním (malba, obklad).
import type { Vec2 } from '../geometry/index.ts';
import { lineIntervals } from '../section/frame.ts';
import { chords } from './face-shape.ts';
import type { FaceRun } from './faces.ts';
import { clipRect, rect, type PlanePolygon } from './polygon.ts';
import type { ZoneBand } from './zones.ts';

export type Span = readonly [number, number];

/** Jak daleko od líce musí podlaha být (mm): na užší proužek mezi stěnou a otvorem lišta nepatří. */
const LEDGE = 50;

/** Úseky líce (u0–u1), podél kterých je v podlaze otvor. */
export function noFloorSpans(run: FaceRun, holes: readonly (readonly Vec2[])[]): Span[] {
  if (!holes.length || run.length < 1) return [];
  return chords(run, -LEDGE).flatMap(({ wall }) =>
    holes.flatMap((h) => lineIntervals(wall.frame, [h]).map(([a, b]): Span => [a + wall.u0, b + wall.u0])),
  );
}

export interface NoFloor {
  readonly spans: readonly Span[];
  /** Je typ úpravy sokl? */
  readonly skirting: (typeId: ZoneBand['typeId']) => boolean;
}

const strips = (net: readonly PlanePolygon[], spans: readonly Span[], b: ZoneBand, bottom: number) =>
  spans.flatMap(([u0, u1]) => clipRect(net, rect(u0, bottom, u1, b.v1)));

/** Pásy soklu, které v úsecích bez podlahy patří zóně `bands[i]` nad ním. */
export function takenFromSkirting(
  net: readonly PlanePolygon[],
  bands: readonly ZoneBand[],
  i: number,
  vb: number,
  no: NoFloor,
): PlanePolygon[] {
  const below = bands[i - 1];
  const own = bands[i];
  if (!no.spans.length || !below || !own || !no.skirting(below.typeId) || no.skirting(own.typeId)) return [];
  return strips(net, no.spans, below, Math.max(below.v0, vb));
}

/** Úseky, které zóně soklu chybějí (jiná úprava jde až k hraně otvoru). */
export const skirtingGaps = (b: ZoneBand, no: NoFloor): readonly Span[] =>
  no.spans.length && no.skirting(b.typeId) ? no.spans : [];
