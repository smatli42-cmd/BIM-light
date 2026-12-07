// Stopa z kreslení čárou (navrh-schodiste-2 část 2.3, rozhodnutí C1, C4, doplňky E1–E2): uživatel kreslí
// čáru se šířkou, která leží na levém / pravém okraji nebo v ose ramene. Každý klik je **konec ramene** –
// hrana ramene leží přesně v kliknutém bodě (žádné skryté odsazení). Za koncem ramene se podesta doplní sama
// podle směru dalšího kliku: rovně = mezipodesta, doleva / doprava = čtverec v rohu, zpět = podesta přes obě
// ramena vedle sebe (U se zrcadlem). V zalomení „zabíhavé“ se rameno, roh a další rameno spojí do jedné zóny
// s lomenými okraji. Čistá geometrie – nástroj z ní skládá `stair.create { footprint }`.
import { add, cross, dist, dot, leftNormal, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairZone } from './footprint.ts';
import type { StairCorner, StairLineAt } from './types.ts';

export type DrawTurn = 'straight' | 'left' | 'right' | 'u-left' | 'u-right';

export interface DrawSettings {
  readonly width: number;
  readonly lineAt: StairLineAt;
  /** Hloubka mezipodesty v rovném lomu (mm). */
  readonly landingDepth: number;
  /** Zrcadlo mezi rameny U (mm). */
  readonly gap: number;
  readonly corner: StairCorner;
}

/** Nakreslené rameno: první a poslední hrana (levý a pravý bod ve směru výstupu). */
export interface DrawnFlight {
  readonly start: readonly [Vec2, Vec2];
  readonly end: readonly [Vec2, Vec2];
  readonly dir: Vec2;
  /** Lom před ramenem (u prvního `straight`) a obrys podesty před ním (u prvního prázdný). */
  readonly turn: DrawTurn;
  readonly landing: readonly Vec2[];
}

/** Odsazení levého a pravého okraje od čáry (doleva kladně). */
function offsets(width: number, lineAt: StairLineAt): [number, number] {
  if (lineAt === 'left') return [0, -width];
  if (lineAt === 'right') return [width, 0];
  return [width / 2, -width / 2];
}

/** Hrana kolmo ke směru d v bodě čáry p. */
export function edgeAt(p: Vec2, d: Vec2, set: DrawSettings): [Vec2, Vec2] {
  const n = leftNormal(d);
  const [l, r] = offsets(set.width, set.lineAt);
  return [add(p, mul(n, l)), add(p, mul(n, r))];
}

/** Bod čáry na hraně (levý okraj / osa / pravý okraj podle polohy čáry). */
export function linePoint(edge: readonly [Vec2, Vec2], lineAt: StairLineAt): Vec2 {
  return lineAt === 'left' ? edge[0] : lineAt === 'right' ? edge[1] : mid(edge[0], edge[1]);
}

/** Druh lomu za ramenem podle bodu c (úhel od směru ramene: do 45° rovně, do 135° roh, jinak zpět). */
export function turnTowards(end: readonly [Vec2, Vec2], d: Vec2, c: Vec2): DrawTurn {
  const v = sub(c, mid(end[0], end[1]));
  const a = (Math.atan2(cross(d, v), dot(d, v)) * 180) / Math.PI;
  if (Math.abs(a) < 45) return 'straight';
  if (Math.abs(a) <= 135) return a > 0 ? 'left' : 'right';
  return a > 0 ? 'u-left' : 'u-right';
}

/** Podesta za koncem ramene a první hrana dalšího ramene pro daný lom. */
export function landingAfter(
  end: readonly [Vec2, Vec2],
  d: Vec2,
  turn: DrawTurn,
  set: DrawSettings,
): { landing: Vec2[]; start: [Vec2, Vec2]; dir: Vec2 } {
  const [L, R] = end;
  const W = set.width;
  const fw = (p: Vec2, k: number) => add(p, mul(d, k));
  const nl = leftNormal(d);
  if (turn === 'straight') {
    const D = set.landingDepth;
    return { landing: [R, fw(R, D), fw(L, D), L], start: [fw(L, D), fw(R, D)], dir: d };
  }
  if (turn === 'left') return { landing: [R, fw(R, W), fw(L, W), L], start: [L, fw(L, W)], dir: nl };
  if (turn === 'right')
    return { landing: [R, fw(R, W), fw(L, W), L], start: [fw(R, W), R], dir: mul(nl, -1) };
  const side = turn === 'u-left' ? 1 : -1;
  const s = (p: Vec2, k: number) => add(p, mul(nl, side * k));
  const near = side > 0 ? L : R;
  const other = side > 0 ? R : L;
  const g = set.gap;
  const landing = [other, fw(other, W), fw(s(near, g + W), W), s(near, g + W)];
  const a = s(near, g);
  const b = s(near, g + W);
  return {
    landing: side > 0 ? landing : landing.reverse(),
    start: side > 0 ? [a, b] : [b, a],
    dir: mul(d, -1),
  };
}

/** Délka ramene od první hrany k bodu c (průmět na směr výstupu). */
export const lengthTo = (start: readonly [Vec2, Vec2], d: Vec2, c: Vec2, lineAt: StairLineAt): number =>
  dot(sub(c, linePoint(start, lineAt)), d);

/** Rameno od první hrany ve směru d dané délky. */
export function flightFrom(
  start: readonly [Vec2, Vec2],
  d: Vec2,
  length: number,
  turn: DrawTurn,
  landing: readonly Vec2[],
): DrawnFlight {
  const end: [Vec2, Vec2] = [add(start[0], mul(d, length)), add(start[1], mul(d, length))];
  return { start: [start[0], start[1]], end, dir: d, turn, landing };
}

/** Další rameno za posledním nakresleným: lom podle bodu c, délka podle `length` (null = až k bodu c). */
export function nextFlight(
  prev: DrawnFlight | null,
  first: Vec2,
  c: Vec2,
  set: DrawSettings,
  length: number | null,
): DrawnFlight | null {
  if (!prev) {
    if (dist(first, c) < 1) return null;
    const d = norm(sub(c, first));
    return flightFrom(edgeAt(first, d, set), d, length ?? dist(first, c), 'straight', []);
  }
  const turn = turnTowards(prev.end, prev.dir, c);
  const l = landingAfter(prev.end, prev.dir, turn, set);
  const L = length ?? lengthTo(l.start, l.dir, c, set.lineAt);
  return L > 0.5 ? flightFrom(l.start, l.dir, L, turn, l.landing) : null;
}

const flightZone = (f: DrawnFlight): StairZone => ({
  kind: 'flight',
  left: [f.start[0], f.end[0]],
  right: [f.start[1], f.end[1]],
  risers: null,
});

/** Spojí rameno a další rameno přes roh do L v jednu zabíhavou zónu (okraje přes rohy čtverce). */
function winderZone(z: StairZone & { kind: 'flight' }, f: DrawnFlight): StairZone {
  const [l, r] = [z.left[z.left.length - 1] as Vec2, z.right[z.right.length - 1] as Vec2];
  const d = norm(sub(l, z.left[z.left.length - 2] as Vec2));
  const W = dist(l, r);
  const left = f.turn === 'left' ? l : add(l, mul(d, W));
  const right = f.turn === 'right' ? r : add(r, mul(d, W));
  return {
    kind: 'flight',
    left: [...z.left.slice(0, -1), left, f.end[0]],
    right: [...z.right.slice(0, -1), right, f.end[1]],
    risers: null,
  };
}

/** Stopa z nakreslených ramen; v rohu do L se zalomením „zabíhavé“ jedna zóna, jinak podesta obrysem. */
export function drawnZones(flights: readonly DrawnFlight[], corner: StairCorner): StairZone[] {
  const zones: StairZone[] = [];
  for (const f of flights) {
    const last = zones[zones.length - 1];
    const bend = f.turn === 'left' || f.turn === 'right';
    if (last?.kind === 'flight' && bend && corner === 'winders') {
      zones[zones.length - 1] = winderZone(last, f);
      continue;
    }
    if (last) zones.push({ kind: 'landing', outline: f.landing.map((p) => ({ ...p })), level: null });
    zones.push(flightZone(f));
  }
  return zones;
}

/** Bod čáry na konci ramene (pro kreslení čáry nástroje a další kliky). */
export const flightLine = (f: DrawnFlight, lineAt: StairLineAt): [Vec2, Vec2] => [
  linePoint(f.start, lineAt),
  linePoint(f.end, lineAt),
];
