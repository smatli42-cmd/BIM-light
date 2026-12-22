// Obrysové funkce (navrh-3d-tvary 5.5, T3): zaoblený obdélník, elipsa, superelipsa a „D“ s rovnými zády jako
// body proti směru hodin. Vzorkují se po úhlu tak, aby krajní body ležely přesně na mírách (obálka sedí).
import type { Vec2 } from '../geometry/index.ts';
import type { ContourFunction, Formula } from './custom-types.ts';

/** Body čtvrtiny oblouku. */
const QUARTER = 24;
const RAD = Math.PI / 180;

export type ContourFunctionKind = 'roundRect' | 'ellipse' | 'superellipse' | 'dShape';

/** Hodnoty funkce v pořadí s popisem; `min` = kolik jich musí být. */
export const CONTOUR_FUNCTIONS: Readonly<
  Record<ContourFunctionKind, { readonly args: readonly string[]; readonly min: number }>
> = {
  roundRect: { args: ['šířka', 'hloubka', 'zaoblení', 'zaoblení předních rohů'], min: 3 },
  ellipse: { args: ['šířka', 'hloubka'], min: 2 },
  superellipse: { args: ['šířka', 'hloubka', 'exponent'], min: 3 },
  dShape: { args: ['šířka', 'hloubka', 'délka rovných boků', 'exponent předku'], min: 3 },
};

export const contourFunctionKind = (c: object): ContourFunctionKind | null =>
  (Object.keys(CONTOUR_FUNCTIONS) as ContourFunctionKind[]).find((k) => k in c) ?? null;

export const contourFunctionArgs = (c: ContourFunction): readonly Formula[] =>
  (Object.values(c) as (readonly Formula[])[])[0] ?? [];

const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

/** Oblouk superelipsy s poloosami a, b kolem c, úhly ve stupních (krajní body přesně). */
function arc(c: Vec2, a: number, b: number, n: number, from: number, to: number, steps: number): Vec2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps;
    const [cos, sin] = t % 90 ? [Math.cos(t * RAD), Math.sin(t * RAD)] : [COS[t] ?? 0, COS[t - 90] ?? 0];
    return { x: c.x + a * pow(cos, 2 / n), y: c.y + b * pow(sin, 2 / n) };
  });
}
/** Kosinus násobků 90° bez zaokrouhlovací chyby. */
const COS: Readonly<Record<number, number>> = { [-180]: -1, [-90]: 0, 0: 1, 90: 0, 180: -1, 270: 0, 360: 1 };

function roundRect(w: number, h: number, back: number, front: number): Vec2[] {
  const corner = (x: number, y: number, r: number, from: number) =>
    r > 0
      ? arc({ x: x - Math.sign(x) * r, y: y - Math.sign(y) * r }, r, r, 2, from, from + 90, QUARTER)
      : [{ x, y }];
  return [
    ...corner(w / 2, -h / 2, back, -90),
    ...corner(w / 2, h / 2, front, 0),
    ...corner(-w / 2, h / 2, front, 90),
    ...corner(-w / 2, -h / 2, back, 180),
  ];
}

const dShape = (w: number, h: number, side: number, n: number): Vec2[] => [
  { x: -w / 2, y: 0 },
  { x: w / 2, y: 0 },
  ...arc({ x: 0, y: side }, w / 2, h - side, n, 0, 180, 2 * QUARTER),
];

const mm = (v: number) => Math.round(v * 10) / 10;

/** Obrys funkce z čísel, nebo česká chyba s číslem hodnoty. */
export function functionRing(
  kind: ContourFunctionKind,
  v: readonly number[],
): Vec2[] | { readonly index: number; readonly message: string } {
  const names = CONTOUR_FUNCTIONS[kind].args;
  const [w = 0, h = 0, c = 0, d] = v;
  for (const i of [0, 1])
    if (!((v[i] ?? 0) > 0))
      return { index: i, message: `${names[i]} obrysu ${mm(v[i] ?? 0)} – musí být kladná` };
  if (kind === 'ellipse') return arc({ x: 0, y: 0 }, w / 2, h / 2, 2, -90, 270, 4 * QUARTER).slice(1);
  if (kind === 'superellipse')
    return c >= 1 && c <= 20
      ? arc({ x: 0, y: 0 }, w / 2, h / 2, c, -90, 270, 4 * QUARTER).slice(1)
      : { index: 2, message: `exponent superelipsy ${mm(c)} – 1 až 20 (2 = elipsa, 4–6 polštář)` };
  if (kind === 'dShape') {
    if (!(c >= 0 && c < h))
      return { index: 2, message: `rovné boky ${mm(c)} – od 0 do hloubky obrysu ${mm(h)}` };
    if (d !== undefined && !(d >= 1 && d <= 20))
      return { index: 3, message: `exponent předku ${mm(d)} – 1 až 20 (2 = půlelipsa)` };
    return dShape(w, h, c, d ?? 2);
  }
  const front = d ?? c;
  const max = Math.min(w / 2, d === undefined ? h / 2 : h);
  for (const [i, r] of [c, front].entries())
    if (!(r >= 0 && r <= max + 1e-6))
      return {
        index: 2 + i,
        message: `zaoblení rohů ${mm(r)} – nejvýš ${mm(max)} (obrys ${mm(w)} × ${mm(h)})`,
      };
  if (c + front > h + 1e-6)
    return { index: 3, message: `zaoblení ${mm(c)} + ${mm(front)} se nevejde do hloubky ${mm(h)}` };
  return roundRect(w, h, Math.min(c, w / 2), Math.min(front, w / 2));
}
