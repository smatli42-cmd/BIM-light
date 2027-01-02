// Vodorovný trám pro korunu zdi pod střechou: půdorys, spodní a horní líc (beam-stops.ts, plate-zone.ts).
import { beamSection, beamSolid, hull2 } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';

/** Směr a tloušťka přímé stěny (oblouk: null – zarážka jen v šířce trámu). */
export interface WallLine {
  readonly dir: Vec2;
  readonly thickness: number;
}

/** Je stěna díl vikýře, který drží pohromadě? */
export const isDormerWall = (model: Model, wall: Wall): boolean =>
  !!wall.generator && !!model.dormers?.[wall.generator.generatorId];

/** Pozednice vikýře leží těsně pod jeho krokvemi; níž jde pozednice domu a čelo nad ní pokračuje (mm). */
const OWN_PLATE = 300;

/**
 * Platí trám pro korunu stěny vikýře? Trám z generátoru krovu ne (pozednici pod čelem v líci fasády přeruší výměna);
 * ručně nakreslený ano, trám podél stěny jen hned pod střechou vikýře (`roof` = výška střechy v místě trámu).
 */
export const meetsDormerWall = (b: Beam, along: boolean, top: number, roof: number): boolean =>
  !b.generator && (!along || roof - top < OWN_PLATE);

const PARALLEL = Math.sin((15 * Math.PI) / 180);

/** Jde trám podél stěny (odchylka do 15°)? */
export const isAlong = (a: Vec2, b: Vec2, line: WallLine | null): boolean => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!line || len < 1) return false;
  return Math.abs(((b.x - a.x) / len) * line.dir.y - ((b.y - a.y) / len) * line.dir.x) <= PARALLEL;
};

/** Vodorovný trám: půdorys, výšky líců a osa. */
export interface FlatBeam {
  readonly polygon: readonly Vec2[];
  readonly z: number;
  readonly top: number;
  readonly axis: readonly [Vec2, Vec2];
  readonly width: number;
  readonly box: Box;
}

/** Obálka: x od–do, y od–do. */
type Box = readonly [number, number, number, number];

export function boxOf(pts: readonly Vec2[]): Box {
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

export const apart = (a: Box, b: Box) => a[1] < b[0] || b[1] < a[0] || a[3] < b[2] || b[3] < a[2];

/** Vodorovný trám → půdorys a spodní líc; šikmý nebo svislý (krokev, sloupek) → null. */
function flatBeam(model: Model, b: Beam): FlatBeam | null {
  countWork('beamStop');
  const s = beamSolid(model, b);
  if (Math.abs(s.axis.a.z - s.axis.b.z) > 1) return null;
  const pts = s.faces.flat();
  const polygon = hull2(pts);
  const width = beamSection(model, b).width;
  const zs = pts.map((p) => p.z);
  const [z, top] = [Math.min(...zs), Math.max(...zs)];
  return polygon.length >= 3
    ? { polygon, z, top, axis: [s.axis.a, s.axis.b], width, box: boxOf(polygon) }
    : null;
}

interface KnownBeam {
  readonly type: unknown;
  readonly storey: unknown;
  readonly flat: FlatBeam | null;
}

const known = new WeakMap<Beam, KnownBeam>();
const square = (c: Beam['startCut']) => !c || c.kind === 'square';

/**
 * Tvar trámu podle objektu trámu (fronta VJ-1): trám s rovnými konci závisí jen na sobě, svém typu a podlaží.
 * Konec seříznutý k jinému prvku závisí i na něm, ten se počítá pro každý model znovu.
 */
export function flatBeamOf(model: Model, b: Beam): FlatBeam | null {
  if (!square(b.startCut) || !square(b.endCut)) return flatBeam(model, b);
  const [type, storey] = [model.beamTypes[b.typeId], model.storeys[b.storeyId]];
  const hit = known.get(b);
  if (hit && hit.type === type && hit.storey === storey) return hit.flat;
  const flat = flatBeam(model, b);
  known.set(b, { type, storey, flat });
  return flat;
}
