// Výběr a přichytávání otvoru (plán stěn Z4, základ 20: společná služba pro všechny prvky).
import { usableModel } from '../draw-guard/drawable.ts';
import { endPoint, nearestOnPath, pathLength, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { roundTo } from '../snap/angle.ts';
import { ROUND_STEP } from '../snap/types.ts';
import { isSelectable } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { getWall } from '../wall/queries.ts';
import { lengthAt, stationAt } from './along.ts';
import { openingOutline } from './draw.ts';
import { openingsOf } from './geometry.ts';
import type { Opening } from './types.ts';

/** Je bod uvnitř obrysu (0), do `tol` od něj (1), nebo mimo (null)? */
function nearness(poly: readonly Vec2[], p: Vec2, tol: number): 0 | 1 | null {
  if (pointInPolygon(p, poly)) return 0;
  const near = poly.some((start, i) => {
    const end = poly[(i + 1) % poly.length] as Vec2;
    return nearestOnPath({ kind: 'line', start, end }, p).distance <= tol;
  });
  return near ? 1 : null;
}

/**
 * Všechny otvory pod bodem (v obrysu v tloušťce stěny, nebo do `tol` od něj) v pořadí přednosti kliku: s oknem nebo
 * dveřmi před prázdným, pak ten, ve kterém bod leží, pak užší. Pod vikýřem leží okno čelní stěny nad dlouhým
 * prázdným otvorem obvodové stěny.
 */
export function openingsUnder(given: Model, view: View, p: Vec2, tol: number): Id[] {
  const model = usableModel(given);
  return Object.values(model.openings)
    .flatMap((o) => {
      if (!isSelectable(model, view, o.id) || o.variant.kind !== 'main') return [];
      const near = nearness(openingOutline(model, o), p, tol);
      return near === null ? [] : [{ o, near, empty: o.fill ? 0 : 1 }];
    })
    .sort((a, b) => a.empty - b.empty || a.near - b.near || a.o.width - b.o.width)
    .map(({ o }) => o.id);
}

/** Otvor, který vezme klik v bodě, nebo null. */
export const openingAt = (model: Model, view: View, p: Vec2, tol: number): Id | null =>
  openingsUnder(model, view, p, tol)[0] ?? null;

export interface OpeningSnap {
  /** Poloha počátku otvoru po přichycení (mm od začátku referenční čáry). */
  readonly offset: number;
  /** Popisek přichycení, nebo null (bez přichycení). */
  readonly label: string | null;
}

/**
 * Přichycení otvoru šířky `width` se středem v `s` (mm po stěně): ke středu stěny, hranou k líci, který
 * stěnu ohraničuje (roh, T), hranou k sousednímu otvoru a osou k ose jiného otvoru podlaží.
 * Bez přichycení se poloha počátku zaokrouhlí na `step` (standard ručního kreslení 2.10: model 10 mm).
 */
export function snapOpening(
  model: Model,
  wallId: Id,
  s: number,
  width: number,
  tol: number,
  exclude?: Id,
  step = ROUND_STEP,
): OpeningSnap {
  const wall = getWall(model, wallId);
  const g = wallGeometry(model, wall);
  const free = s - width / 2;
  const cands: { offset: number; label: string }[] = [
    { offset: pathLength(wall.path) / 2 - width / 2, label: 'střed stěny' },
  ];
  for (const side of ['ref', 'opp'] as const) {
    cands.push({ offset: lengthAt(wall.path, endPoint(g.faces[side], 'start')), label: 'líc' });
    cands.push({ offset: lengthAt(wall.path, endPoint(g.faces[side], 'end')) - width, label: 'líc' });
  }
  for (const o of openingsOf(model, wallId)) {
    if (o.id === exclude) continue;
    cands.push({ offset: o.offset + o.width, label: 'otvor' }, { offset: o.offset - width, label: 'otvor' });
  }
  for (const o of Object.values(model.openings)) {
    if (o.id === exclude || o.hostId === wallId || o.storeyId !== wall.storeyId) continue;
    const c = centerOf(model, o);
    cands.push({ offset: lengthAt(wall.path, c) - width / 2, label: 'osa otvoru' });
  }
  let best: OpeningSnap = { offset: roundTo(free, step), label: null };
  let d = tol;
  for (const c of cands)
    if (Math.abs(c.offset - free) <= d) {
      d = Math.abs(c.offset - free);
      best = c;
    }
  return best;
}

/** Střed otvoru na referenční čáře hostitele. */
export const centerOf = (model: Model, o: Opening): Vec2 =>
  stationAt(getWall(model, o.hostId).path, o.offset + o.width / 2).point;
