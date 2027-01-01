// Úhlové kroky a pomocné čáry (katalog kreslení 2: kroky 0° / 90° vůči předchozí stěně + 45°,
// Shift drží jen 0° / 90°; délka myší se zaokrouhluje na 10 mm).
import { add, dist, dot, len, mul, sub, type Vec2 } from '../geometry/index.ts';
import { inDirection, type GuideTol } from './direction.ts';
import { ROUND_STEP, type SnapResult, type SnapRow } from './types.ts';

const RAD = Math.PI / 180;

export const roundTo = (v: number, step = ROUND_STEP): number => Math.round(v / step) * step;

/** Rozdíl dvou úhlů v radiánech (0..π). */
export function angleDiff(a: number, b: number): number {
  const d = (((a - b + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return Math.abs(d - Math.PI);
}

interface Step {
  readonly angle: number;
  readonly diff: number;
  readonly label: string;
}

function stepLabel(k: number, step: number, hasPrev: boolean): string {
  const a = k * step;
  if (a === 0) return hasPrev ? 'rovně' : 'vodorovně';
  if (a === 180) return 'zpět';
  if (a % 90 === 0) return hasPrev ? 'pravý úhel' : 'svisle';
  return `${a % 180 > 90 ? 180 - (a % 180) : a % 180}°`;
}

/** Úhlové kroky: krok ve stupních (výchozí 45°) a směry hran jiných prvků (rovnoběžně / kolmo). */
export interface AngleSteps {
  readonly step?: number;
  readonly edgeDirs?: readonly number[];
  /** Krok zaokrouhlení délky (mm); výchozí ROUND_STEP. */
  readonly round?: number;
  /** Dosah přitažení směru (mm) a pomocných čar – direction.ts. */
  readonly reach?: number | undefined;
  readonly guideTol?: GuideTol;
}

/** Nejbližší úhlový krok k danému směru; s `edgeDirs` i rovnoběžka a kolmice k hraně (polární sledování). */
export function nearestStep(
  phi: number,
  prevDir: number | null,
  orthoOnly: boolean,
  o: AngleSteps = {},
): Step {
  const step = orthoOnly ? 90 : (o.step ?? 45);
  const base = prevDir ?? 0;
  let best: Step | null = null;
  const consider = (angle: number, label: string) => {
    const diff = angleDiff(phi, angle);
    if (!best || diff < best.diff - 1e-9) best = { angle, diff, label };
  };
  for (let k = 0; k < 360 / step; k++) consider(base + k * step * RAD, stepLabel(k, step, prevDir !== null));
  if (!orthoOnly)
    for (const d of o.edgeDirs ?? [])
      for (let k = 0; k < 4; k++)
        consider(d + (k * Math.PI) / 2, k % 2 ? 'kolmo k hraně' : 'rovnoběžně s hranou');
  return best as unknown as Step;
}

/** Pomocná čára: bod na paprsku, který leží vodorovně / svisle od některého rohu. */
function guideOnRay(from: Vec2, u: Vec2, near: Vec2, corners: readonly Vec2[], tolOf: GuideTol) {
  let best: { q: Vec2; p: Vec2; d: number } | null = null;
  const tryAt = (l: number, p: Vec2, tol: number) => {
    if (!(l > 0)) return;
    const q = add(from, mul(u, l));
    const d = dist(q, near);
    if (d <= tol && (!best || d < best.d)) best = { q, p, d };
  };
  for (const p of corners) {
    if (Math.abs(u.x) > 0.05) tryAt((p.x - from.x) / u.x, p, tolOf('x', p));
    if (Math.abs(u.y) > 0.05) tryAt((p.y - from.y) / u.y, p, tolOf('y', p));
  }
  return best as { q: Vec2; p: Vec2; d: number } | null;
}

/** Přichycení směru od předchozího bodu k úhlovému kroku; null = směr je volný. */
export function snapAngle(
  raw: Vec2,
  from: Vec2,
  prevDir: number | null,
  orthoOnly: boolean,
  corners: readonly Vec2[],
  tol: number,
  steps: AngleSteps = {},
): SnapResult | null {
  const v = sub(raw, from);
  if (len(v) < 1e-6) return null;
  const st = nearestStep(Math.atan2(v.y, v.x), prevDir, orthoOnly, steps);
  if (!orthoOnly && !inDirection(st.diff, len(v), steps.reach)) return null;
  const u = { x: Math.cos(st.angle), y: Math.sin(st.angle) };
  const l = Math.max(0, dot(v, u));
  const g = guideOnRay(from, u, add(from, mul(u, l)), corners, steps.guideTol ?? (() => tol));
  if (g) return { point: g.q, snap: info('guide', 'pomocná čára'), guides: [[g.p, g.q]] };
  return { point: add(from, mul(u, roundTo(l, steps.round))), snap: info('angle', st.label), guides: [] };
}

const info = (kind: 'angle' | 'guide', label: string) => ({ kind, label, index: 0, count: 1 });

/** Nejbližší řádek zarovnání textu do tolerance (null = žádný). */
export function nearestRow(
  y: number,
  rows: readonly SnapRow[],
  tol: number,
  than = Infinity,
): SnapRow | null {
  let best: SnapRow | null = null;
  for (const r of rows)
    if (Math.abs(y - r.y) <= Math.min(tol, than) && (!best || Math.abs(y - r.y) < Math.abs(y - best.y)))
      best = r;
  return best;
}

/**
 * Volný bod: pomocné čáry vodorovně / svisle od rohů a řádky zarovnání textů, jinak zaokrouhlení
 * (výchozí 10 mm, na papíře `round` 0,5 mm).
 */
export function freePoint(
  raw: Vec2,
  from: Vec2 | null,
  corners: readonly Vec2[],
  tol: number,
  round: number = ROUND_STEP,
  rows: readonly SnapRow[] = [],
  /** Řádek má přednost i před bližší pomocnou čárou od rohu (text v půdorysu). */
  rowsFirst = false,
  guideTol: GuideTol = () => tol,
): SnapResult {
  let gx: Vec2 | null = null;
  let gy: Vec2 | null = null;
  for (const p of corners) {
    if (Math.abs(raw.x - p.x) <= guideTol('x', p) && (!gx || Math.abs(raw.x - p.x) < Math.abs(raw.x - gx.x)))
      gx = p;
    if (Math.abs(raw.y - p.y) <= guideTol('y', p) && (!gy || Math.abs(raw.y - p.y) < Math.abs(raw.y - gy.y)))
      gy = p;
  }
  const row = nearestRow(raw.y, rows, tol, gy && !rowsFirst ? Math.abs(raw.y - gy.y) - 1e-9 : Infinity);
  if (gx || gy || row) {
    const y = row ? row.y : gy ? gy.y : roundTo(raw.y, round);
    const point = { x: gx ? gx.x : roundTo(raw.x, round), y };
    const guides: [Vec2, Vec2][] = [];
    if (gx) guides.push([gx, point]);
    if (row) guides.push([row.from, { x: point.x, y: row.line }]);
    else if (gy) guides.push([gy, point]);
    return { point, snap: info('guide', row ? row.label : 'pomocná čára'), guides };
  }
  if (from) {
    const v = sub(raw, from);
    const l = len(v);
    if (l > 1e-6) return { point: add(from, mul(v, roundTo(l, round) / l)), snap: null, guides: [] };
  }
  return { point: { x: roundTo(raw.x, round), y: roundTo(raw.y, round) }, snap: null, guides: [] };
}
