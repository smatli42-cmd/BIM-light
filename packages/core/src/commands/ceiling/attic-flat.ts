// Rovný podhled místo podkroví: výška, ve které se vejde nad celou místnost, a proč se někdy celý nevejde.
import { facesOver } from '../../ceiling/above.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import {
  DEFAULT_CEILING_DROP,
  MIN_CEILING_DROP,
  type Ceiling,
  type CeilingHeight,
} from '../../ceiling/types.ts';
import { intersectPolys, polygonsArea } from '../../covering/polygon.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { zAt } from '../../wall-roof/underside.ts';

/** Nejníž, kam podhled jde (mm nad podlahou). */
const LEAST = 2000;
/** Rozdíl ploch, který je jen zaokrouhlení (mm²). */
const SAME = 1e4;

/** Nejnižší místo konstrukce nad podhledem (mm nad podlahou). */
const lowest = (m: Model, c: Ceiling, s: CeilingSolved): number =>
  Math.min(
    ...facesOver(m, c, s.plan, s.floor).flatMap((f) =>
      intersectPolys(s.plan, f.region).flatMap((p) => p.outer.map((q) => zAt(f, q) - s.floor)),
    ),
  );

/** Výchozí výška podhledu, snížená, aby se vešel celý. Pod nízkou stěnu se nevejde nikdy, pak platí `part`. */
export function flatHeight(m: Model, c: Ceiling, part: number): CeilingHeight {
  const s = solvedCeiling(m, c.id);
  if (!s) return { from: 'floor', value: part };
  const fits = Math.min(s.structure - s.floor - DEFAULT_CEILING_DROP, lowest(m, c, s) - MIN_CEILING_DROP);
  return { from: 'floor', value: fits < LEAST ? part : Math.floor(fits / 10) * 10 };
}

/** Proč rovný podhled nekryje celou místnost. */
export function partly(m: Model, id: Id): string[] {
  const s = solvedCeiling(m, id);
  if (!s) return [];
  const area = s.regions.reduce((sum, r) => sum + polygonsArea(r.polygons), 0);
  if (area > polygonsArea(s.boards) - SAME) return [];
  const mm = (v: number) =>
    Math.round(v)
      .toLocaleString('cs')
      .replace(/\u00a0/g, ' ');
  const low = lowest(m, s.ceiling, s);
  if (!(low < s.bottom - s.floor)) return [];
  const why = low < LEAST ? `, a níž než ${mm(LEAST)} mm podhled nejde` : '';
  return [
    `Rovný podhled ve výšce ${mm(s.bottom - s.floor)} mm nekryje celou místnost: střecha je nejníž ${mm(low)} mm nad podlahou${why}.`,
  ];
}
