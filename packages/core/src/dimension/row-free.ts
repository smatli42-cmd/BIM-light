// Je pro novou kótovací čáru volno? V pásu čáry a jejího čísla nesmí ležet číslo ani souběžná čára jiné kóty,
// ani šipka a písmeno značky řezu.
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Model } from '../model/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { inRow, numberAt } from './row.ts';
import type { Dimension } from './types.ts';

const ARROW_ROLE = 'šipka řezu';

/** Pás nové kóty `d` (není ještě v modelu) proti dosavadním kótám jejího podlaží a značkám řezů `marks`. */
export function rowIsFree(
  model: Model,
  d: Dimension,
  scale: number,
  paper: DimensionSettings,
  marks: readonly Primitive[] = [],
): boolean {
  const own = numberAt(model, d, scale, paper)[0];
  if (!own) return true;
  const angle = own.number.angle;
  const at = (p: { x: number; y: number }) => inRow({ at: p, angle, text: '' }, angle);
  const [a, b] = own.ends.map(at);
  if (!a || !b) return true;
  const [s0, s1] = [Math.min(a.s, b.s), Math.max(a.s, b.s)];
  // Číslo nad čarou, pod čarou stejná mezera pro čísla řady vedle.
  const [t0, t1] = [a.t - paper.textGap * scale, a.t + (2 * paper.textGap + paper.textHeight) * scale];
  const inside = (s: number, t: number, half: number, tall: number) =>
    s + half > s0 && s - half < s1 && t + tall > t0 && t - tall < t1;
  // Čára řezu kóty běžně kříží, šipka a písmeno na jejím konci ne.
  const onMark = marks.some((p) => {
    if (p.kind === 'text') {
      const q = at(p.at);
      const half = (Math.max(textWidth(p.text, p.heightMm), p.heightMm) * scale) / 2;
      return inside(q.s, q.t, half, half);
    }
    if (p.kind !== 'line' || p.source.role !== ARROW_ROLE) return false;
    const q = p.points.map(at);
    const [s, t] = [q.map((x) => x.s), q.map((x) => x.t)];
    const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
    const half = (v: number[]) => (Math.max(...v) - Math.min(...v)) / 2;
    return inside(mid(s), mid(t), half(s), half(t));
  });
  if (onMark) return false;
  return Object.values(model.dimensions)
    .filter((x) => x.storeyId === d.storeyId && x.id !== d.id)
    .flatMap((x) => numberAt(model, x, scale, paper))
    .every((x) => {
      const texts = [x.number, ...x.below].map((p) => inRow(p, angle));
      const hit = texts.some((p) => {
        const [w, h] = [(textWidth(p.text, paper.textHeight) * scale) / 2, (paper.textHeight * scale) / 2];
        const [cos, sin] = [Math.abs(Math.cos(p.turn)), Math.abs(Math.sin(p.turn))];
        return inside(p.s, p.t, cos * w + sin * h, sin * w + cos * h);
      });
      const [p, q] = x.ends.map(at);
      const line =
        !!p && !!q && Math.abs(p.t - q.t) < 1 && inside((p.s + q.s) / 2, p.t, Math.abs(p.s - q.s) / 2, 0);
      return !hit && !line;
    });
}
