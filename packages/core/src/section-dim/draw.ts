// Kresba délkové kóty v řezu podle ČSN (jako kóta v půdorysu): kótovací čára, šikmé čárky na koncích, krátké
// odkazové čáry, číslo nad čarou (u svislé kóty natočené, čitelné zprava). Čáry, barvy, velikosti a formát
// z položek kresby `dimension.*` (dimension/look.ts, základy 11, 29). Viditelnost podle skupiny anotací (základ 28).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { formatDimension } from '../dimension/format.ts';
import type { DimensionLook } from '../dimension/look.ts';
import { drawMarker } from '../dimension/marker.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import type { SectionDimension } from './types.ts';

/** Co kresba kóty potřebuje z kóty (i generované kóty výkresu obkladu, room-elevation/draw-dims.ts). */
export interface DimLike extends Pick<SectionDimension, 'id' | 'orientation' | 'textShift'> {
  /** Generovaná kóta: posun čísla od kótovací čáry (mm, záporný = pod čáru), aby nekrylo sousední (spread.ts). */
  readonly textLift?: number;
  /** Text místo čísla („1/2“). */
  readonly text?: string;
}

/** Směr kótovací čáry tak, aby číslo nad ní bylo čitelné zprava a zdola. */
export function sectionDimAxis(d: Pick<DimLike, 'orientation'>, [a, b]: readonly [Vec2, Vec2]): Vec2 {
  if (d.orientation === 'vertical') return { x: 0, y: 1 };
  if (d.orientation === 'horizontal') return { x: 1, y: 0 };
  const t = norm(sub(b, a));
  return t.x < -1e-9 || (Math.abs(t.x) <= 1e-9 && t.y < 0) ? mul(t, -1) : t;
}

/** Dosah kótovaných prvků napříč kótou pro oba konce (null = neznámý). */
export type DimReach = readonly [[number, number] | null, [number, number] | null];

/** Směr odkazových čar: kolmo ke kótovací čáře, doprava nebo nahoru. */
export const sideAxis = (along: Vec2): Vec2 =>
  along.y === 0 ? { x: 0, y: 1 } : { x: Math.abs(along.y), y: along.y < 0 ? along.x : -along.x + 0 };

/**
 * Odkazová čára konce kóty: známe-li dosah prvku a kótovací čára leží mimo něj, vede od okraje prvku
 * (mezera od prvku) až za kótovací čáru (přesah) – jako v půdorysu; jinak krátká čára napříč kótovací čárou.
 */
function extension(
  p: Vec2,
  along: Vec2,
  set: DimensionSettings,
  scale: number,
  reach: [number, number] | null,
): Vec2[] {
  const over = set.extensionOvershoot * scale;
  const side = sideAxis(along);
  const at = dot(p, side);
  const pt = (t: number): Vec2 =>
    along.x === 0 ? { x: t, y: p.y } : along.y === 0 ? { x: p.x, y: t } : add(p, mul(side, t - at));
  if (reach && at > reach[1]) return [pt(reach[1] + set.extensionGap * scale), pt(at + over)];
  if (reach && at < reach[0]) return [pt(reach[0] - set.extensionGap * scale), pt(at - over)];
  return [pt(at - over), pt(at + over)];
}

const dimValueText = (d: DimLike, [a, b]: readonly [Vec2, Vec2], set: DimensionSettings) =>
  d.text ?? formatDimension(Math.hypot(b.x - a.x, b.y - a.y), set);

/** Místo čísla kóty v řezu nad čarou (u svislé natočené, čitelné zprava) i s posunem a polovina jeho délky. */
export function sectionDimNumber(
  d: DimLike,
  pts: readonly [Vec2, Vec2],
  set: DimensionSettings,
  scale: number,
): { at: Vec2; half: number; text: string } {
  const [a, b] = pts;
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const t = sectionDimAxis(d, pts);
  const gap = (set.textGap + set.textHeight / 2) * scale + (d.textLift ?? 0);
  const shift = d.textShift ?? 0;
  const text = dimValueText(d, pts, set);
  const half = (text.length * set.textHeight * 0.6 * scale) / 2;
  return {
    at: { x: x + t.x * shift - t.y * gap, y: y + t.y * shift + t.x * gap },
    half,
    text,
  };
}

function sectionDimText(
  d: DimLike,
  pts: readonly [Vec2, Vec2],
  set: DimensionSettings,
  scale: number,
  color: string,
): Primitive {
  const { at, text } = sectionDimNumber(d, pts, set, scale);
  const t = sectionDimAxis(d, pts);
  return {
    kind: 'text',
    at,
    text,
    heightMm: set.textHeight,
    angle: Math.atan2(t.y, t.x),
    ...(set.textBold ? { bold: true } : {}),
    ...(set.fontFamily ? { font: set.fontFamily } : {}),
    color,
    source: { dimensionId: d.id, role: 'číslo kóty' },
  };
}

/** Kótovací čára prodloužená pod číslo posunuté mimo kótu (ČSN 01 3130, jako v půdorysu). */
function underNumber(d: DimLike, pts: readonly [Vec2, Vec2], set: DimensionSettings, scale: number): Vec2[] {
  if (!d.textShift || d.textLift !== undefined) return [];
  const t = sectionDimAxis(d, pts);
  const { at, half } = sectionDimNumber(d, pts, set, scale);
  const [lo, hi] = dot(pts[0], t) <= dot(pts[1], t) ? pts : [pts[1], pts[0]];
  const gap = set.extensionGap * scale;
  // Konec prodloužení leží na kótovací čáře, `v` = míra podél ní.
  const on = (v: number): Vec2 =>
    t.x === 0 ? { ...lo, y: v } : t.y === 0 ? { ...lo, x: v } : add(lo, mul(t, v - dot(lo, t)));
  const mid = dot(at, t);
  if (mid - half < dot(lo, t)) return [on(mid - half - gap), lo];
  return mid + half > dot(hi, t) ? [hi, on(mid + half + gap)] : [];
}

/** Role odkazové čárky k číslu: při otočení kresby na listu jde s číslem na druhou stranu (sheet/turn.ts). */
export const NUMBER_LEADER = 'čárka k číslu';

/** Odkazová čárka od úseku k číslu, které kvůli sousedům leží mimo něj (spread.ts). */
function numberLeader(d: DimLike, pts: readonly [Vec2, Vec2], set: DimensionSettings, scale: number): Vec2[] {
  const t = sectionDimAxis(d, pts);
  const shift = d.textShift ?? 0;
  const length = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  if (d.textLift === undefined || Math.abs(shift) <= length / 2) return [];
  const { at } = sectionDimNumber(d, pts, set, scale);
  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  const n = { x: -t.y, y: t.x };
  const back = Math.sign(dot(sub(at, mid), n)) * (set.textHeight / 2 + set.textGap / 4) * scale;
  return [mid, { x: at.x - n.x * back, y: at.y - n.y * back }];
}

/** Šikmá čárka v řezu vždy „/“ (dosavadní vzhled i u svislé kóty); u kolmé kóty 45° ke kótovací čáře. */
const TICK_DIR = { x: 1, y: 0 };

/** Kóta v řezu podle vzhledu z položek kresby (zakončení, čáry, číslo, jednotky). */
export function drawSectionDim(
  d: DimLike,
  pts: [Vec2, Vec2],
  look: DimensionLook,
  scale: number,
  reach: DimReach = [null, null],
): Primitive[] {
  const { set } = look;
  const source = (role: string) => ({ dimensionId: d.id, role });
  const line = (points: Vec2[], role: string, stroke: Stroke | null): Primitive[] =>
    stroke ? [{ kind: 'line', points, closed: false, stroke, source: source(role) }] : [];
  const [a, b] = pts;
  const along = sectionDimAxis(d, pts);
  const tick = d.orientation === 'aligned' ? along : TICK_DIR;
  const dir = norm(sub(b, a));
  const over = set.lineExtension * scale;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const out = line([sub(a, mul(dir, over)), add(b, mul(dir, over))], 'kótovací čára', look.line);
  const under = underNumber(d, pts, set, scale);
  if (under.length) out.push(...line(under, 'kótovací čára', look.line));
  const leader = numberLeader(d, pts, set, scale);
  if (leader.length) out.push(...line(leader, NUMBER_LEADER, look.extension));
  for (const [i, p] of [a, b].entries()) {
    const at = { at: p, dir: set.marker === 'tick' ? tick : dir, mid };
    if (look.marker)
      out.push(...drawMarker(set.marker, at, set.markerSize * scale, look.marker, source('značka kóty')));
    out.push(...line(extension(p, along, set, scale, reach[i] ?? null), 'odkazová čára', look.extension));
  }
  if (look.text !== null) out.push(sectionDimText(d, pts, set, scale, look.text));
  return out;
}
