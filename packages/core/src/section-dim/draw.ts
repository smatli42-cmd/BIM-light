// Kresba délkové kóty v řezu podle ČSN (jako kóta v půdorysu): kótovací čára, šikmé čárky na koncích, krátké
// odkazové čáry, číslo nad čarou (u svislé kóty natočené, čitelné zprava). Čáry, barvy, velikosti a formát
// z položek kresby `dimension.*` (dimension/look.ts, základy 11, 29). Viditelnost podle skupiny anotací (základ 28).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { add, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { formatDimension } from '../dimension/format.ts';
import { dimensionLookIn, type DimensionLook } from '../dimension/look.ts';
import { drawMarker } from '../dimension/marker.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { annotationState } from '../view/effective.ts';
import type { SectionDimension } from './types.ts';
import { sectionRefCoord } from './value.ts';
import { sectionRefReach } from './reach.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { viewShows } from '../view/hidden.ts';

/** Co kresba kóty potřebuje z kóty (i generované kóty výkresu obkladu, room-elevation/draw-dims.ts). */
export interface DimLike extends Pick<SectionDimension, 'id' | 'orientation' | 'textShift'> {
  /** Generovaná kóta: posun čísla od kótovací čáry (mm, záporný = pod čáru), aby nekrylo sousední (spread.ts). */
  readonly textLift?: number;
  /** Text místo čísla („1/2“). */
  readonly text?: string;
}

/** Body kóty na výkrese řezu (začátek a konec kótovací čáry); null = odkaz neplatí. */
export function sectionDimPoints(model: Model, s: Section, d: SectionDimension): [Vec2, Vec2] | null {
  const a = sectionRefCoord(model, s, d.a);
  const b = sectionRefCoord(model, s, d.b);
  if (a === null || b === null) return null;
  return d.orientation === 'vertical'
    ? [
        { x: d.offset, y: a },
        { x: d.offset, y: b },
      ]
    : [
        { x: a, y: d.offset },
        { x: b, y: d.offset },
      ];
}

/** Dosah kótovaných prvků napříč kótou pro oba konce (null = neznámý). */
export type DimReach = readonly [[number, number] | null, [number, number] | null];

/**
 * Odkazová čára konce kóty: známe-li dosah prvku a kótovací čára leží mimo něj, vede od okraje prvku
 * (mezera od prvku) až za kótovací čáru (přesah) – jako v půdorysu; jinak krátká čára napříč kótovací čárou.
 */
function extension(
  p: Vec2,
  vertical: boolean,
  set: DimensionSettings,
  scale: number,
  reach: [number, number] | null,
): Vec2[] {
  const over = set.extensionOvershoot * scale;
  const at = vertical ? p.x : p.y;
  const pt = (t: number): Vec2 => (vertical ? { x: t, y: p.y } : { x: p.x, y: t });
  if (reach && at > reach[1]) return [pt(reach[1] + set.extensionGap * scale), pt(at + over)];
  if (reach && at < reach[0]) return [pt(reach[0] - set.extensionGap * scale), pt(at - over)];
  return across(p, vertical, over);
}

/** Krátká odkazová čára napříč kótovací čárou na jejím konci. */
function across(p: Vec2, vertical: boolean, ext: number): Vec2[] {
  return vertical
    ? [
        { x: p.x - ext, y: p.y },
        { x: p.x + ext, y: p.y },
      ]
    : [
        { x: p.x, y: p.y - ext },
        { x: p.x, y: p.y + ext },
      ];
}

const dimValueText = (d: DimLike, [a, b]: readonly [Vec2, Vec2], set: DimensionSettings) =>
  d.text ?? formatDimension(Math.abs(d.orientation === 'vertical' ? b.y - a.y : b.x - a.x), set);

/** Místo čísla kóty v řezu nad čarou (u svislé natočené, čitelné zprava) i s posunem a polovina jeho délky. */
export function sectionDimNumber(
  d: DimLike,
  pts: readonly [Vec2, Vec2],
  set: DimensionSettings,
  scale: number,
): { at: Vec2; half: number; text: string } {
  const [a, b] = pts;
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const gap = (set.textGap + set.textHeight / 2) * scale + (d.textLift ?? 0);
  const shift = d.textShift ?? 0;
  const text = dimValueText(d, pts, set);
  const half = (text.length * set.textHeight * 0.6 * scale) / 2;
  return {
    at: d.orientation === 'vertical' ? { x: x - gap, y: y + shift } : { x: x + shift, y: y + gap },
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
  return {
    kind: 'text',
    at,
    text,
    heightMm: set.textHeight,
    angle: d.orientation === 'vertical' ? Math.PI / 2 : 0,
    ...(set.textBold ? { bold: true } : {}),
    ...(set.fontFamily ? { font: set.fontFamily } : {}),
    color,
    source: { dimensionId: d.id, role: 'číslo kóty' },
  };
}

/** Kótovací čára prodloužená pod číslo posunuté mimo kótu (ČSN 01 3130, jako v půdorysu). */
function underNumber(d: DimLike, pts: readonly [Vec2, Vec2], set: DimensionSettings, scale: number): Vec2[] {
  if (!d.textShift || d.textLift !== undefined) return [];
  const key = d.orientation === 'vertical' ? 'y' : 'x';
  const { at, half } = sectionDimNumber(d, pts, set, scale);
  const [lo, hi] = pts[0][key] <= pts[1][key] ? pts : [pts[1], pts[0]];
  const gap = set.extensionGap * scale;
  if (at[key] - half < lo[key]) return [{ ...lo, [key]: at[key] - half - gap }, lo];
  return at[key] + half > hi[key] ? [hi, { ...hi, [key]: at[key] + half + gap }] : [];
}

/** Role odkazové čárky k číslu: při otočení kresby na listu jde s číslem na druhou stranu (sheet/turn.ts). */
export const NUMBER_LEADER = 'čárka k číslu';

/** Odkazová čárka od úseku k číslu, které kvůli sousedům leží mimo něj (spread.ts). */
function numberLeader(d: DimLike, pts: readonly [Vec2, Vec2], set: DimensionSettings, scale: number): Vec2[] {
  const [along, across] = d.orientation === 'vertical' ? (['y', 'x'] as const) : (['x', 'y'] as const);
  const shift = d.textShift ?? 0;
  if (d.textLift === undefined || Math.abs(shift) <= Math.abs(pts[1][along] - pts[0][along]) / 2) return [];
  const { at } = sectionDimNumber(d, pts, set, scale);
  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  const edge =
    at[across] - Math.sign(at[across] - mid[across]) * (set.textHeight / 2 + set.textGap / 4) * scale;
  return [mid, { ...at, [across]: edge }];
}

/** Šikmá čárka v řezu vždy „/“ (dosavadní vzhled i u svislé kóty). */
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
  const vertical = d.orientation === 'vertical';
  const dir = norm(sub(b, a));
  const over = set.lineExtension * scale;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const out = line([sub(a, mul(dir, over)), add(b, mul(dir, over))], 'kótovací čára', look.line);
  const under = underNumber(d, pts, set, scale);
  if (under.length) out.push(...line(under, 'kótovací čára', look.line));
  const leader = numberLeader(d, pts, set, scale);
  if (leader.length) out.push(...line(leader, NUMBER_LEADER, look.extension));
  for (const [i, p] of [a, b].entries()) {
    const at = { at: p, dir: set.marker === 'tick' ? TICK_DIR : dir, mid };
    if (look.marker)
      out.push(...drawMarker(set.marker, at, set.markerSize * scale, look.marker, source('značka kóty')));
    out.push(...line(extension(p, vertical, set, scale, reach[i] ?? null), 'odkazová čára', look.extension));
  }
  if (look.text !== null) out.push(sectionDimText(d, pts, set, scale, look.text));
  return out;
}

const lookOf = (model: Model, s: Section, d: SectionDimension) =>
  dimensionLookIn(
    model.display,
    s,
    annotationFacts(d.id, 'dimension', { kind: 'sectionDim' }, d.annotationLayerId),
  );

/** Jedna kóta řezu pro myš: kresba a místo jejího čísla (střed, polovina délky a výšky); null = není vidět. */
export function sectionDimView(model: Model, s: Section, d: SectionDimension) {
  const pts = sectionDimPoints(model, s, d);
  const look = lookOf(model, s, d);
  if (!pts || !look.visible) return null;
  const { at, half } = sectionDimNumber(d, pts, look.set, s.scale);
  return {
    prims: drawSectionDim(d, pts, look, s.scale),
    at,
    half,
    high: (look.set.textHeight / 2) * s.scale,
  };
}

/** Délkové kóty řezu (skupina anotací, funkce grafiky kategorie kót). */
export function drawSectionDims(model: Model, s: Section, log?: SkipLog): Primitive[] {
  return Object.values(model.sectionDims ?? {}).flatMap(
    each(log, 'sectionDim', (d) => {
      if (
        d.sectionId !== s.id ||
        !viewShows(model, s, d.id) ||
        !annotationState(model.display, s, { kind: 'sectionDim' }, d.annotationLayerId).visible
      )
        return [];
      const pts = sectionDimPoints(model, s, d);
      const look = lookOf(model, s, d);
      return pts && look.visible
        ? drawSectionDim(d, pts, look, s.scale, [
            sectionRefReach(model, s, d.a),
            sectionRefReach(model, s, d.b),
          ])
        : [];
    }),
  );
}
