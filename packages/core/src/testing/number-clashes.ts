// Čísla kót, která se ve výkresu kryjí (nález 1-8): obdélníky textů na papíře, i pod různým úhlem a mezi řadami.
import type { Drawing } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { dot, sub, vec, type Vec2 } from '../geometry/index.ts';

interface TextBox {
  readonly name: string;
  readonly at: Vec2;
  readonly u: Vec2;
  readonly half: readonly [number, number];
}

/** Písmena vyplní asi 9/10 výšky řádku; dotyk se za krytí nepočítá. */
const FILL = 0.9;

function overlap(a: TextBox, b: TextBox): boolean {
  const d = sub(b.at, a.at);
  const axes = [a.u, b.u].flatMap((u) => [u, vec(-u.y, u.x)]);
  const reach = (x: TextBox, n: Vec2) =>
    Math.abs(dot(x.u, n)) * x.half[0] + Math.abs(dot(vec(-x.u.y, x.u.x), n)) * x.half[1];
  return axes.every((n) => Math.abs(dot(d, n)) < reach(a, n) + reach(b, n) - 1);
}

/** Dvojice čísel kót „id:text × id:text“, která se v kresbě v měřítku `scale` kryjí. */
export function numberClashes(drawing: Pick<Drawing, 'primitives'>, scale: number): string[] {
  const boxes = drawing.primitives.flatMap((p): TextBox[] => {
    if (p.kind !== 'text' || !p.source.dimensionId) return [];
    const half = [(textWidth(p.text, p.heightMm) * scale) / 2, (p.heightMm * scale * FILL) / 2] as const;
    return [{ name: `${p.source.dimensionId}:${p.text}`, at: p.at, u: vec(Math.cos(p.angle), Math.sin(p.angle)), half }]; // prettier-ignore
  });
  return boxes.flatMap((a, i) =>
    boxes.slice(i + 1).flatMap((b) => (overlap(a, b) ? [[a.name, b.name].sort().join(' × ')] : [])),
  );
}
