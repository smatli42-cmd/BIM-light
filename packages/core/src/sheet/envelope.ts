// Obálka kresby včetně textů (rozsah kresby na výkrese, velikost obrázku ve výkazu).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Šířka textu s rezervou (podíl výšky): velká a široká písmena jsou širší než průměrný znak, rámeček je nesmí uříznout. */
function safeWidth(text: string, h: number): number {
  let sum = 0;
  for (const ch of text) sum += /[MWmw@%]/.test(ch) ? 1.05 : /\p{Lu}/u.test(ch) ? 0.9 : 0.62;
  return Math.max(textWidth(text, h), sum * h);
}

/** Rohy textu: odhad šířky písma a výška i s dotahy, natočení a kotva (jako vykreslení). */
function textCorners(p: Extract<Primitive, { kind: 'text' }>, scale: number): Vec2[] {
  const h = p.heightMm * scale;
  const w = safeWidth(p.text, h) + (p.spacingMm ?? 0) * scale * p.text.length;
  const x0 = p.align === 'left' ? 0 : p.align === 'right' ? -w : -w / 2;
  const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
  const at = (x: number, y: number) => ({ x: p.at.x + x * c - y * s, y: p.at.y + x * s + y * c });
  const half = h * 0.75;
  return [at(x0, -half), at(x0 + w, -half), at(x0 + w, half), at(x0, half)];
}

const points = (p: Primitive, scale: number): readonly Vec2[] =>
  p.kind === 'text' ? textCorners(p, scale) : p.kind === 'line' ? p.points : p.polygon;

/** Obálka primitiv kresby včetně celých textů (bez okraje); prázdná kresba = null. */
export function envelope(d: Drawing): Box | null {
  let min = { x: Infinity, y: Infinity };
  let max = { x: -Infinity, y: -Infinity };
  for (const p of d.primitives)
    for (const q of points(p, d.scale)) {
      min = { x: Math.min(min.x, q.x), y: Math.min(min.y, q.y) };
      max = { x: Math.max(max.x, q.x), y: Math.max(max.y, q.y) };
    }
  return Number.isFinite(min.x) ? { min, max } : null;
}
