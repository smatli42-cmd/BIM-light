// Zakončení kótovací čáry podle nastavení kót stylu (Revit Tick Mark, Archicad Marker Type): šikmá čárka
// 45° (ČSN 01 3420, ISO 129-1), tečka, plná a otevřená šipka (ISO 129-1, úhel 30°). Velikost na papíře.
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import { add, dot, mul, rotate, sub, type Vec2 } from '../geometry/index.ts';
import type { DimensionMarker } from '../style/dimension-settings.ts';

/** Poloviční úhel hrotu šipky (ISO 129-1: 30° celkem). */
const ARROW_HALF = Math.PI / 12;
/** Počet úseků obrysu tečky. */
const DOT_SEGMENTS = 16;

export interface MarkerInput {
  readonly at: Vec2;
  /** Směr kótovací čáry v bodě. */
  readonly dir: Vec2;
  /** Bod uprostřed kótovací čáry – šipka míří od něj ven. */
  readonly mid: Vec2;
}

/** Zakončení v mm modelu; `size` = velikost na papíře × měřítko. */
export function drawMarker(
  kind: DimensionMarker,
  m: MarkerInput,
  size: number,
  stroke: Stroke,
  source: PrimitiveSource,
): Primitive[] {
  const line = (points: Vec2[], closed = false): Primitive => ({
    kind: 'line',
    points,
    closed,
    stroke,
    source,
  });
  const fill = (polygon: Vec2[]): Primitive => ({
    kind: 'fill',
    polygon,
    color: stroke.color,
    transparency: 0,
    source,
  });
  if (kind === 'tick') {
    const d = rotate(m.dir, { x: 0, y: 0 }, Math.PI / 4);
    return [line([sub(m.at, mul(d, size / 2)), add(m.at, mul(d, size / 2))])];
  }
  if (kind === 'dot') {
    const r = size / 4;
    const ring = Array.from({ length: DOT_SEGMENTS }, (_, i) => {
      const a = (2 * Math.PI * i) / DOT_SEGMENTS;
      return { x: m.at.x + r * Math.cos(a), y: m.at.y + r * Math.sin(a) };
    });
    return [fill(ring), line(ring, true)];
  }
  // Šipka: hrot v bodě, ramena dovnitř kóty (proti směru „ven“).
  const out = dot(sub(m.at, m.mid), m.dir) >= 0 ? m.dir : mul(m.dir, -1);
  const back = mul(out, -size);
  const wings = [rotate(back, { x: 0, y: 0 }, ARROW_HALF), rotate(back, { x: 0, y: 0 }, -ARROW_HALF)].map(
    (w) => add(m.at, mul(w, 1 / Math.cos(ARROW_HALF))),
  );
  const [w1, w2] = wings as [Vec2, Vec2];
  if (kind === 'arrow') return [fill([m.at, w1, w2]), line([m.at, w1, w2], true)];
  return [line([w1, m.at, w2])];
}
