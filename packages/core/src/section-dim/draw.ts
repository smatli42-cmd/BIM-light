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

/** Co kresba kóty potřebuje z kóty (i generované kóty výkresu obkladu, room-elevation/draw-dims.ts). */
export type DimLike = Pick<SectionDimension, 'id' | 'orientation'>;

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

/** Číslo kóty v řezu nad čarou (u svislé natočené, čitelné zprava). */
function sectionDimText(
  d: DimLike,
  a: Vec2,
  b: Vec2,
  mid: Vec2,
  set: DimensionSettings,
  scale: number,
  color: string,
): Primitive {
  const vertical = d.orientation === 'vertical';
  const gap = (set.textGap + set.textHeight / 2) * scale;
  return {
    kind: 'text',
    at: vertical ? { x: mid.x - gap, y: mid.y } : { x: mid.x, y: mid.y + gap },
    text: formatDimension(Math.abs(vertical ? b.y - a.y : b.x - a.x), set),
    heightMm: set.textHeight,
    angle: vertical ? Math.PI / 2 : 0,
    ...(set.textBold ? { bold: true } : {}),
    ...(set.fontFamily ? { font: set.fontFamily } : {}),
    color,
    source: { dimensionId: d.id, role: 'číslo kóty' },
  };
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
  for (const [i, p] of [a, b].entries()) {
    const at = { at: p, dir: set.marker === 'tick' ? TICK_DIR : dir, mid };
    if (look.marker)
      out.push(...drawMarker(set.marker, at, set.markerSize * scale, look.marker, source('značka kóty')));
    out.push(...line(extension(p, vertical, set, scale, reach[i] ?? null), 'odkazová čára', look.extension));
  }
  if (look.text !== null) out.push(sectionDimText(d, a, b, mid, set, scale, look.text));
  return out;
}

/** Délkové kóty řezu (skupina anotací, funkce grafiky kategorie kót). */
export function drawSectionDims(model: Model, s: Section, log?: SkipLog): Primitive[] {
  return Object.values(model.sectionDims ?? {}).flatMap(
    each(log, 'sectionDim', (d) => {
      if (
        d.sectionId !== s.id ||
        !annotationState(model.display, s, { kind: 'sectionDim' }, d.annotationLayerId).visible
      )
        return [];
      const pts = sectionDimPoints(model, s, d);
      const look = dimensionLookIn(
        model.display,
        s,
        annotationFacts(d.id, 'dimension', { kind: 'sectionDim' }, d.annotationLayerId),
      );
      return pts && look.visible
        ? drawSectionDim(d, pts, look, s.scale, [
            sectionRefReach(model, s, d.a),
            sectionRefReach(model, s, d.b),
          ])
        : [];
    }),
  );
}
