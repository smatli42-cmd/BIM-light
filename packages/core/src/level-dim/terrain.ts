// Výšková kóta terénu u nároží stavby v půdorysu (DSP, české zvyklosti; vzor Arditu): kroužek s vyplněnou
// polovinou a malým čtvercem bodu, šikmá odkazová čára k vodorovné poličce, nad ní „RT=-0,150“ (rostlý
// terén), pod ní „UT=-0,150“ (upravený terén). Terén zatím v modelu není – RT a UT jsou čísla u značky
// (mm k ±0,000); až bude terén, vezmou se z něj. Značka je navázaná na roh stěny (líc u konce stěny), takže
// se s ním posune. Popisky a co se zobrazí (RT, UT, obojí) řídí položka kresby `levelDim.terrain`.
import { usableModel } from '../draw-guard/drawable.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Primitive, PrimitiveSource } from '../drawing/primitives.ts';
import { dist, endPoint, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { LevelLook, TerrainLabels } from './look.ts';
import { levelText } from './text.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import { modelEnvelope } from '../section/elevations.ts';
import { absoluteText, elevationText } from './value.ts';

/** Roh stěny: líc (ref / opp) u konce stěny. */
export interface CornerAnchor {
  readonly wallId: Id;
  readonly end: 'start' | 'end';
  readonly face: 'ref' | 'opp';
}

export const DEFAULT_TERRAIN_LABELS: TerrainLabels = { rt: 'RT', ut: 'UT', show: 'both' };

/** Roh stěny podlaží nejblíž bodu (do `tol` mm); null = žádný. */
export function cornerAt(model: Model, storeyId: Id, p: Vec2, tol: number): CornerAnchor | null {
  let best: CornerAnchor | null = null;
  let bestD = tol;
  for (const w of allWalls(usableModel(model))) {
    if (w.storeyId !== storeyId || w.variant.kind !== 'main') continue;
    const g = wallGeometry(model, w);
    for (const face of ['ref', 'opp'] as const)
      for (const end of ['start', 'end'] as const) {
        const d = dist(endPoint(g.faces[face], end), p);
        if (d <= bestD) [best, bestD] = [{ wallId: w.id, end, face }, d];
      }
  }
  return best;
}

/** Bod rohu z modelu; null = stěna už neexistuje nebo ji nejde spočítat (K6-2: jinak by nešla ani smazat). */
export function cornerPoint(model: Model, a: CornerAnchor): Vec2 | null {
  const w = usableModel(model).elements[a.wallId];
  if (!w || w.category !== 'wall') return null;
  return endPoint(wallGeometry(model, w).faces[a.face], a.end);
}

/** Řádky textu kóty terénu podle stylu: „RT=-0,150“, „UT=-0,150“ (absolutně „m n. m.“). */
export function terrainLines(
  model: Model,
  look: Pick<LevelLook, 'terrain' | 'format'>,
  v: { rt: number | null; ut: number | null; absolute: boolean },
): string[] {
  const l = look.terrain ?? DEFAULT_TERRAIN_LABELS;
  const fmt = (z: number) =>
    v.absolute ? absoluteText(model, z, look.format) : elevationText(z, look.format);
  const row = (label: string, z: number | null) => `${label}=${z === null ? '?' : fmt(z)}`;
  const rows: string[] = [];
  if (l.show !== 'ut') rows.push(row(l.rt, v.rt));
  if (l.show !== 'rt') rows.push(row(l.ut, v.ut));
  return rows;
}

/** Přibližná šířka textu na papíře (mm) – společný odhad v `drawing/text-width.ts`. */
export { textWidth };

export const circle = (c: Vec2, r: number, a0: number, a1: number, n = 24): Vec2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  });

/** Pero kóty: skrytá značka nebo hodnota = prázdný seznam. */
export interface Painter {
  readonly text: (at: Vec2, t: string) => Primitive[];
  readonly line: (points: Vec2[], closed?: boolean) => Primitive[];
  readonly fill: (polygon: Vec2[]) => Primitive[];
}

export function painter(id: Id, look: LevelLook): Painter {
  const source: PrimitiveSource = { dimensionId: id, role: 'výšková kóta' };
  const { mark, text } = look;
  return {
    text: (at, t) => (text ? [levelText(look, text, at, t, source)] : []),
    line: (points, closed = false) => (mark ? [{ kind: 'line', points, closed, stroke: mark, source }] : []),
    fill: (polygon) => (mark ? [{ kind: 'fill', polygon, color: mark.color, transparency: 0, source }] : []),
  };
}

/** Kroužek s polovinou plnou, čtverec bodu, odkazová čára k poličce, řádky nad a pod ní (`th` v mm modelu). */
export function drawTerrainMark(
  m: { point: Vec2; textAt: Vec2; lines: readonly string[] },
  r: number,
  th: number,
  p: Painter,
): Primitive[] {
  const shelf = Math.max(...m.lines.map((t) => textWidth(t, th)), r * 2);
  const dir = m.textAt.x >= m.point.x ? 1 : -1;
  const end = { x: m.textAt.x + dir * shelf, y: m.textAt.y };
  const mid = (m.textAt.x + end.x) / 2;
  const q = r * 0.35;
  const square = [
    { x: m.point.x - q, y: m.point.y - q },
    { x: m.point.x + q, y: m.point.y - q },
    { x: m.point.x + q, y: m.point.y + q },
    { x: m.point.x - q, y: m.point.y + q },
  ];
  const [top, bottom] = m.lines;
  const out = [
    ...p.fill(circle(m.point, r, 0, Math.PI)),
    ...p.line(circle(m.point, r, 0, 2 * Math.PI), true),
    ...p.line(square, true),
    ...p.line([m.point, m.textAt, end]),
  ];
  if (top) out.push(...p.text({ x: mid, y: m.textAt.y + th * 0.8 }, top));
  if (bottom) out.push(...p.text({ x: mid, y: m.textAt.y - th * 0.8 }, bottom));
  return out;
}

/** Výchozí odsazení textu kóty terénu na papíře (mm): šikmo ven od budovy (od středu obálky modelu). */
export const TERRAIN_OFFSET = 12;

export function terrainTextAt(model: Model, point: Vec2, scale: number): Vec2 {
  const env = modelEnvelope(model);
  const c = env ? { x: (env.min.x + env.max.x) / 2, y: (env.min.y + env.max.y) / 2 } : { x: 0, y: 0 };
  const sx = point.x >= c.x ? 1 : -1;
  const sy = point.y >= c.y ? 1 : -1;
  const k = TERRAIN_OFFSET * scale;
  return { x: point.x + sx * k, y: point.y + sy * k * 0.6 };
}
