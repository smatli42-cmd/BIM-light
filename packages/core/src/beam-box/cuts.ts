// Jak kaslík upraví podhled a strop z desky: nad trámem jejich desky nejsou (jdou po kaslíku), rovný podhled se protáhne až
// k němu a šikmina začne až za ním. Izolace stropu nad kaslíkem zůstává.
import { insideRing } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import { minus } from '../ceiling/minus.ts';
import type { CeilingSolved } from '../ceiling/solve.ts';
import {
  intersectPolys,
  planePolygon,
  polygonsArea,
  unionAll,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Model, Status } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { boxOutlines } from './outline.ts';
import { hasBoxes } from './plain.ts';
import { ccwRing } from './ring.ts';
import { solvedBoxes, type BoxSolved } from './solve.ts';
import { boxStrips } from './strips.ts';
import { claddingOf } from './surfaces.ts';

/** Nejvyšší líc podhledu, ke kterému čelo dojde. */
const topOf = (b: BoxSolved) => Math.max(...b.spans.flatMap((p) => [p.left.top, p.right.top]), b.bottom);
/** O kolik protažený podhled zasahuje do svého původního okraje, ať mezi nimi nezůstane spára (mm). */
const LAP = 5;
/** O kolik ve stropu z desky: jeho vrstvy končí v pokosu se střechou, v protažené části jdou rovně dál (mm). */
const MITER = 100;
/** Menší kousek je zaokrouhlení (mm²). */
const LEAST = 100;

/** Půdorysy kaslíků, které zasahují do podhledu nebo stropu s viditelným lícem ve výšce `z`. */
const boxesAt = (m: Model, z: number, status: Status): PlanePolygon[] =>
  solvedBoxes(m)
    .filter((b) => b.box.variant.kind === 'main' && canJoinStatus(b.box.status, status))
    .filter((b) => z > b.bottom - 1 && z < topOf(b) + 1)
    .flatMap(boxOutlines)
    .map((r) => ({ outer: ccwRing(r), holes: [] }));

/** Půdorysy kaslíků, ke kterým dojde šikmina podhledu `id`: pod kaslíkem její desky nejsou. */
const boxesOnSlope = (m: Model, id: string): PlanePolygon[] =>
  solvedBoxes(m)
    .filter((b) => b.box.variant.kind === 'main')
    .flatMap((b) =>
      boxOutlines(b).filter((_, i) => {
        const p = b.spans[i];
        return [p?.left, p?.right].some((e) => e?.join === 'slope' && e.surface?.id === id);
      }),
    )
    .map((r) => ({ outer: ccwRing(r), holes: [] }));

/** Leží bod na kaslíku, který zasahuje do podhledu ve výšce `z`? */
export const boxAt = (m: Model, p: Vec2, z: number): boolean =>
  hasBoxes(m) &&
  solvedBoxes(m).some(
    (b) => z > b.bottom - 1 && z < topOf(b) + 1 && boxOutlines(b).some((r) => insideRing(p, r)),
  );

const stripsOf = (m: Model, id: string, z: number, back: number): PlanePolygon[] =>
  boxStrips(m)
    .filter((s) => s.surface.id === id && Math.abs(s.top - z) < 0.5)
    .flatMap((s) => s.area(back));

const real = (list: readonly PlanePolygon[]) => list.filter((p) => polygonsArea([p]) > LEAST);

/** Podhled s kaslíky: rovné plochy protažené k nim a bez nich, šikminy bez obojího. */
export function boxedCeiling(m: Model, s: CeilingSolved): CeilingSolved {
  if (s.ceiling.variant.kind !== 'main') return s;
  const gone: PlanePolygon[] = [];
  const regions = s.regions.flatMap((r) => {
    const strips = stripsOf(m, s.ceiling.id, r.bottom, LAP);
    const boxes = boxesAt(m, r.bottom, s.ceiling.status);
    if (!strips.length && !boxes.length) return [r];
    gone.push(...strips, ...boxes);
    const polygons = real(
      minus(
        strips.reduce((a, p) => unionAll(a, [p]), [...r.polygons]),
        boxes,
      ),
    );
    return polygons.length ? [{ ...r, polygons }] : [];
  });
  gone.push(...(s.slopes.length ? boxesOnSlope(m, s.ceiling.id) : []));
  if (!gone.length) return s;
  const slopes = s.slopes.flatMap((p) => {
    const polygons = real(gone.reduce((a, g) => minus(a, [g]), [...p.polygons]));
    return polygons.length ? [{ ...p, polygons }] : [];
  });
  return { ...s, regions, slopes };
}

export interface SlabBoxCut {
  /** Kaslíky a protažená část, ve které vrstvy jdou rovně až ke kaslíku. */
  readonly rings: readonly PlanePolygon[];
  readonly strips: readonly PlanePolygon[];
  /** Kolik vrstev odspodu se upraví. */
  readonly layers: number;
}

/** Úprava spodních vrstev stropu z desky kaslíky; null = žádný do něj nezasahuje. */
export function slabBoxCut(m: Model, slab: Slab): SlabBoxCut | null {
  if (slab.slabFunction !== 'ceiling' || !hasBoxes(m) || !m.storeys[slab.storeyId]) return null;
  const z = slabLevels(m, slab).bottom;
  const strips = stripsOf(m, slab.id, z, MITER);
  const own = [...planePolygon(slab.outline), ...strips];
  const rings = boxesAt(m, z, slab.status).filter((r) => polygonsArea(intersectPolys([r], own)) > 1);
  const { layers } = claddingOf(m, slabLayers(m, slab));
  return (rings.length || strips.length) && layers.length ? { rings, strips, layers: layers.length } : null;
}
