// Pomůcka testů: čísla kót v kresbě, jejich obdélníky a dvojice, které se kryjí (VK2612-1, VK2712-1).
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';

export type DimText = Extract<Primitive, { kind: 'text' }>;

export const dimNumbers = (ps: readonly Primitive[]): DimText[] =>
  ps.filter((p): p is DimText => p.kind === 'text' && p.source.role === 'číslo kóty');

/** Obdélník čísla v mm výkresu: střed a poloviny stran. */
export function numberBox(t: DimText, scale: number) {
  const [w, h] = [(textWidth(t.text, t.heightMm) * scale) / 2, (t.heightMm * scale) / 2];
  const up = Math.abs(Math.sin(t.angle)) > 0.5;
  return { t, x: t.at.x, y: t.at.y, w: up ? h : w, h: up ? w : h };
}

/** Dvojice čísel, jejichž obdélníky se kryjí. */
export function numberClashes(ps: readonly Primitive[], scale: number): string[] {
  const boxes = dimNumbers(ps).map((t) => numberBox(t, scale));
  return boxes.flatMap((p, i) =>
    boxes
      .slice(i + 1)
      .filter((q) => Math.abs(p.x - q.x) < p.w + q.w && Math.abs(p.y - q.y) < p.h + q.h)
      .map((q) => `${p.t.text} × ${q.t.text} (${p.t.source.dimensionId?.split('/').slice(1).join('/')})`),
  );
}
