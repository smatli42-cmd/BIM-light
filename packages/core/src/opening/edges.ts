// Hrany otvoru pro kóty a přichytávání (plán stěn Z4): hrana = příčná úsečka přes stěnu v místě počátku
// ('start') nebo konce ('end') otvoru; u niky jen do její hloubky. Hrana leží v rovině stavebního
// otvoru (jádra), proto se po změně tloušťky nebo skladby nehýbe vůči referenční čáře.
import type { Path } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { getWall, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import { jambPoint } from './jamb-map.ts';
import { openingSpan } from './geometry.ts';
import type { Opening } from './types.ts';

export type OpeningEdge = 'start' | 'end';

/**
 * Offsety (od, do) příčné úsečky otvoru: celá tloušťka, u niky jen hloubka od líce. `s` = místo po stěně
 * (lichoběžníková stěna má líce jinde v každém místě; výchozí střed otvoru).
 */
export function openingAcross(model: Model, o: Opening, s?: number): [number, number] {
  const wall = getWall(model, o.hostId);
  const f = wallSection(model, wall, undefined, fracAt(wall, s ?? o.offset + o.width / 2)).faces;
  if (o.kind !== 'niche') return [f.ref, f.opp];
  const face = o.side === 'ref' ? f.ref : f.opp;
  const other = o.side === 'ref' ? f.opp : f.ref;
  return [face, face + Math.sign(other - face) * o.depth];
}

/** Osa otvoru: příčná úsečka přes stěnu uprostřed šířky, u niky jen do její hloubky. */
export const openingAxisPath = (model: Model, o: Opening): Path =>
  openingEdgePath(model, o, 'start', o.width / 2);

/** Hrana otvoru; `inset` = posun dovnitř otvoru (nejužší místo u bezrámového okna, window/narrow.ts). */
export function openingEdgePath(model: Model, o: Opening, edge: OpeningEdge, inset = 0): Path {
  const host = getWall(model, o.hostId);
  const { s0, s1 } = openingSpan(o);
  const s = edge === 'start' ? s0 + inset : s1 - inset;
  const [a, b] = openingAcross(model, o, s);
  return { kind: 'line', start: jambPoint(host.path, o, s, a), end: jambPoint(host.path, o, s, b) };
}
