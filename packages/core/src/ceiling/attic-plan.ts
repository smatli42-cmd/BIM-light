// Podhled v podkroví v půdorysu a v pohledu na strop (P10): čáry zlomů a popiska se sklonem v ploše šikminy.
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { slopeAngle } from './attic.ts';
import { foldLines } from './attic-parts.ts';
import type { CeilingSolved } from './solve.ts';

/** Zlomy v ploše místnosti jako čáry. */
export const drawFolds = (m: Model, s: CeilingSolved, stroke: Stroke | undefined): Primitive[] =>
  stroke
    ? foldLines(m, s).map((points): Primitive => ({
        ...{ kind: 'line', points, closed: false, stroke },
        source: { elementId: s.ceiling.id, role: 'zlom podhledu' },
      }))
    : [];

export interface SlopeTag {
  readonly polygons: readonly PlanePolygon[];
  readonly mark: string;
  readonly text: string;
}

/** Popisky šikmin, každá ve své největší ploše. */
export const slopeTags = (s: CeilingSolved): SlopeTag[] =>
  s.slopes.map((p) => ({
    polygons: [...p.polygons].sort((a, b) => polygonsArea([b]) - polygonsArea([a])).slice(0, 1),
    mark: p.type.mark,
    text: `${String(Math.round(slopeAngle(p.plane) * 10) / 10).replace('.', ',')}°`,
  }));
