// Entita DXF → tvary 2D kresby v jejích souřadnicích (OCS: výtažení (0, 0, −1) zrcadlí, návrh Editor 2D -1, 7.2).
import { ellipsePath } from '../drafting/curves.ts';
import type { DraftShape } from '../drafting/types.ts';
import { FLIP, mapAffine } from './affine.ts';
import { hatchShapes, solidShapes } from './hatch.ts';
import { pathShape, splinePath } from './paths.ts';
import { mtextShapes, textShapes } from './text.ts';
import type { Rec } from './types.ts';
import { BadEntity, flag, need, numbersOf, numOf, pointOf, pointsOf, strOf, toNumber } from './values.ts';

const RAD = Math.PI / 180;

function radius(r: Rec): number {
  const v = need(r, 40);
  if (!(v > 0)) throw new BadEntity('poloměr');
  return v;
}

/** LWPOLYLINE: vrchol začíná kódem 10, vyboulení 42 platí pro úsek za ním. */
function lwpolyline(r: Rec): DraftShape | null {
  const points: { x: number; y: number }[] = [];
  const bulges: number[] = [];
  for (const [c, v] of r.pairs) {
    if (c === 10) {
      points.push({ x: toNumber(v), y: 0 });
      bulges.push(0);
    } else if (c === 20 && points.length) (points[points.length - 1] as { y: number }).y = toNumber(v);
    else if (c === 42 && points.length) bulges[bulges.length - 1] = toNumber(v);
  }
  return pathShape({ points, bulges, closed: flag(r, 70, 1) });
}

/** POLYLINE s vrcholy VERTEX (bez řídicích bodů vyhlazení). */
function polyline(r: Rec): DraftShape | null {
  const vs = r.children.filter((v) => v.type === 'VERTEX' && !flag(v, 70, 16));
  return pathShape({
    points: vs.map((v) => pointOf(v, 10)),
    bulges: vs.map((v) => numOf(v, 42, 0)),
    closed: flag(r, 70, 1),
  });
}

/** Elipsa je v souřadnicích světa; opačná normála obrátí vedlejší osu (úhly se zápornými znaménky). */
function ellipse(r: Rec): DraftShape | null {
  const c = pointOf(r, 10);
  const axis = pointOf(r, 11);
  if (Math.hypot(axis.x, axis.y) < 1e-9) throw new BadEntity('elipsa');
  let [from, to] = [numOf(r, 41, 0) / RAD, numOf(r, 42, 2 * Math.PI) / RAD];
  if (Math.abs(to - from) > 359.99) [from, to] = [0, 360];
  else if (numOf(r, 230, 1) < 0) [from, to] = [-to, -from];
  return pathShape(ellipsePath(c, { x: c.x + axis.x, y: c.y + axis.y }, need(r, 40), from, to));
}

const spline = (r: Rec): DraftShape | null => {
  const p = splinePath({
    degree: numOf(r, 71, 3),
    knots: numbersOf(r.pairs, 40),
    control: pointsOf(r.pairs, 10),
    weights: numbersOf(r.pairs, 41),
    fit: pointsOf(r.pairs, 11),
  });
  if (!p) throw new BadEntity('křivka');
  return pathShape(p);
};

const leader = (r: Rec): DraftShape | null => {
  const points = pointsOf(r.pairs, 10);
  return pathShape({ points, bulges: points.slice(1).map(() => 0), closed: false });
};

type Read = (r: Rec) => DraftShape | null | readonly DraftShape[];

/** Druhy entit a převod; `ocs` = souřadnice v OCS (zrcadlí se podle normály). */
const KINDS: Readonly<Record<string, { read: Read; ocs?: true }>> = {
  LINE: { read: (r) => pathShape({ points: [pointOf(r, 10), pointOf(r, 11)], bulges: [0], closed: false }) },
  LWPOLYLINE: { read: lwpolyline, ocs: true },
  POLYLINE: { read: polyline, ocs: true },
  CIRCLE: { read: (r) => ({ kind: 'circle', center: pointOf(r, 10), radius: radius(r) }), ocs: true },
  ARC: {
    read: (r) => ({
      kind: 'arc',
      center: pointOf(r, 10),
      radius: radius(r),
      start: need(r, 50) * RAD,
      end: need(r, 51) * RAD,
    }),
    ocs: true,
  },
  ELLIPSE: { read: ellipse },
  SPLINE: { read: spline },
  TEXT: { read: textShapes, ocs: true },
  ATTRIB: { read: textShapes, ocs: true },
  ATTDEF: { read: textShapes, ocs: true },
  MTEXT: { read: mtextShapes },
  HATCH: { read: hatchShapes, ocs: true },
  SOLID: { read: solidShapes, ocs: true },
  TRACE: { read: solidShapes, ocs: true },
  LEADER: { read: leader },
};

/** Kreslí entita čáry nebo plochy (ne jen popisek mezi bloky knihovny)? */
export const isDrawing = (r: Rec): boolean => r.type in KINDS && !/TEXT|ATT/.test(r.type);

/** Leží entita v rovině výkresu? Nakloněná 3D entita se přeskočí. */
export const isFlat = (r: Rec): boolean =>
  Math.abs(numOf(r, 210, 0)) < 1e-6 && Math.abs(numOf(r, 220, 0)) < 1e-6;
export const isFlipped = (r: Rec): boolean => numOf(r, 230, 1) < 0;

/** Síť (POLYLINE 16, 64) je 3D. */
const isMesh = (r: Rec) => r.type === 'POLYLINE' && (flag(r, 70, 16) || flag(r, 70, 64));

/** Tvary entity; null = druh se nenačítá; vyhodí BadEntity, když jsou hodnoty nečitelné. */
export function entityShapes(r: Rec): DraftShape[] | null {
  const kind = KINDS[r.type];
  if (!kind || !isFlat(r) || isMesh(r)) return null;
  const got = kind.read(r);
  const shapes = got === null ? [] : Array.isArray(got) ? (got as DraftShape[]) : [got as DraftShape];
  return kind.ocs && isFlipped(r) ? shapes.map((s) => mapAffine(s, FLIP)) : shapes;
}

/** Text natočený jinak než vodorovně (kresba text nenatočí → hlášení). */
export const isTurnedText = (r: Rec): boolean =>
  /TEXT|ATT/.test(r.type) &&
  (Math.abs(numOf(r, 50, 0) % 360) > 0.5 ||
    (strOf(r, 11) !== undefined && r.type === 'MTEXT' && Math.abs(numOf(r, 21, 0)) > 0.01));
