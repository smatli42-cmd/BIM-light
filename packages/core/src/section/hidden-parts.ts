// Zakryté hrany schodiště v řezu (K5, navrh-schodiste-2 část 5.1 „Řez: … zakryté čárkovaně“; ČSN 01 3420):
// hrana schodiště za rovinou řezu, kterou zakrývá jen průřez téhož schodiště (druhé rameno U za řezaným
// ramenem, podesta za ním), se kreslí čárkovaně; zakrytí stěnou nebo deskou se nekreslí (české zvyklosti).
// Rozdíl „viditelné bez vlastního průřezu“ minus „viditelné“ po úsečce.
import type { Vec2 } from '../geometry/index.ts';
import { visibleParts, type Drawn, type Occluder } from './occlude.ts';

type Seg = [Vec2, Vec2];

/** Parametr bodu na úsečce a–b (0…1). */
const param = (a: Vec2, b: Vec2, p: Vec2) => {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const l2 = d.x * d.x + d.y * d.y;
  return l2 < 1e-12 ? 0 : ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2;
};

/** Úseky `more`, které nejsou v `less` (obojí části téže úsečky a–b). */
function minus(a: Vec2, b: Vec2, more: readonly Seg[], less: readonly Seg[]): Seg[] {
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const cut = less.map(
    ([p, q]) => [param(a, b, p), param(a, b, q)].sort((x, y) => x - y) as [number, number],
  );
  const out: Seg[] = [];
  for (const [p, q] of more) {
    let parts: [number, number][] = [
      [param(a, b, p), param(a, b, q)].sort((x, y) => x - y) as [number, number],
    ];
    for (const [c0, c1] of cut)
      parts = parts.flatMap(([t0, t1]) => {
        if (c1 <= t0 || c0 >= t1) return [[t0, t1]];
        return [
          ...(c0 > t0 ? [[t0, c0] as [number, number]] : []),
          ...(c1 < t1 ? [[c1, t1] as [number, number]] : []),
        ];
      });
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (const [t0, t1] of parts) if ((t1 - t0) * len > 1) out.push([at(t0), at(t1)]);
  }
  return out;
}

/**
 * Části úsečky prvku `e` zakryté jen jeho vlastním průřezem (`řez:<id>`) a pohledem na řezaná tělesa téhož
 * prvku (hloubka 0 – zbytek řezaného ramene za rovinou).
 */
export function hiddenByOwnCut(
  a: Vec2,
  b: Vec2,
  e: Drawn,
  occ: readonly Occluder[],
  seen: readonly Seg[],
): Seg[] {
  const own = `řez:${e.elementId}`;
  if (!occ.some((o) => o.elementId === own)) return [];
  const without = visibleParts(
    a,
    b,
    e,
    occ.filter((o) => o.elementId !== own && !(o.elementId === e.elementId && o.depth <= 1)),
  );
  return minus(a, b, without, seen);
}
