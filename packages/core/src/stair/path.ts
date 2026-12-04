// Osa ramen ze zadané čáry (katalog-schodiste 3): čára vlevo / vpravo se posune o polovinu šířky ramene
// do osy (průsečíky posunutých úseků v lomech). Kontrola tvaru: lom s podestou jen rovně nebo v pravém úhlu,
// lom se zabíhavými stupni pod libovolným úhlem do 150° (S4a).
import { add, cross, dist, dot, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import type { StairCorner, StairLineAt } from './types.ts';

/** Největší úhel otočení v lomu se zabíhavými stupni (°). */
const WINDER_TURN_MAX = 150;

const MIN_SEGMENT = 1;

/** Směry úseků čáry (jednotkové). */
export const segmentDirs = (pts: readonly Vec2[]): Vec2[] =>
  pts.slice(1).map((p, i) => norm(sub(p, pts[i] as Vec2)));

/** Chyba tvaru čáry, nebo null. */
export function pathError(pts: readonly Vec2[], corners: readonly StairCorner[] = []): string | null {
  if (pts.length < 2) return 'Čára schodiště potřebuje aspoň 2 body';
  for (let i = 1; i < pts.length; i++)
    if (dist(pts[i] as Vec2, pts[i - 1] as Vec2) < MIN_SEGMENT) return `Úsek ${i} čáry má nulovou délku`;
  const dirs = segmentDirs(pts);
  for (let i = 1; i < dirs.length; i++) {
    const a = dirs[i - 1] as Vec2;
    const b = dirs[i] as Vec2;
    const straight = Math.abs(cross(a, b)) < 1e-3 && dot(a, b) > 0;
    const square = Math.abs(dot(a, b)) < 1e-3;
    const turn = (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI;
    if (corners[i - 1] === 'winders') {
      if (turn > WINDER_TURN_MAX) return `Lom ${i}: zabíhavé stupně nejvýš do ${WINDER_TURN_MAX}°`;
    } else if (!straight && !square)
      return `Lom ${i}: s podestou jen rovně nebo v pravém úhlu (jiný úhel – zabíhavé stupně)`;
  }
  return null;
}

/** Posun bodu k ose: o kolik doleva (kladně) se má čára posunout. */
const shiftOf = (lineAt: StairLineAt, width: number): number =>
  lineAt === 'left' ? -width / 2 : lineAt === 'right' ? width / 2 : 0;

/** Osa ramen (střed šířky) ze zadané čáry. Předpokládá platný tvar (pathError = null). */
export function centerPath(pts: readonly Vec2[], lineAt: StairLineAt, width: number): Vec2[] {
  const o = shiftOf(lineAt, width);
  if (o === 0) return pts.map((p) => ({ ...p }));
  const dirs = segmentDirs(pts);
  return pts.map((p, i) => {
    const a = dirs[Math.max(0, i - 1)] as Vec2;
    const b = dirs[Math.min(dirs.length - 1, i)] as Vec2;
    if (i === 0 || i === pts.length - 1 || Math.abs(cross(a, b)) < 1e-6)
      return add(p, mul(leftNormal(i === 0 ? b : a), o));
    if (!isSquareTurn(a, b)) return offsetPolyline(pts.slice(i - 1, i + 2), o)[1] as Vec2;
    // Pravoúhlý lom: průsečík posunutých úseků = posun o o v obou normálách.
    return add(add(p, mul(leftNormal(a), o)), mul(leftNormal(b), o));
  });
}

/** Je lom pravoúhlý (ne rovný)? */
export const isSquareTurn = (a: Vec2, b: Vec2): boolean => Math.abs(dot(a, b)) < 1e-3;
