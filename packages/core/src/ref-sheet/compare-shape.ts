// Tvary pro porovnání model × výkres (navrh-pdf-podklad 6.2, PM4): obrys jako lomené čáry s číslem hrany,
// obal a největší odchylka hran (oboustranná – hrana modelu od nejbližší čáry výkresu a naopak).
import { pathPolyline, segOf } from '../geometry/bulge-path.ts';
import { dist, type Vec2 } from '../geometry/vec.ts';
import type { RefRect } from './types.ts';

/** Obrys v mm: body, vyboulení (výkres; model bez oblouků), otvory. */
export interface CmpRing {
  readonly points: readonly (readonly number[])[];
  readonly bulges?: readonly number[];
}
/** Otvor: obrys, nebo jen body (tak je vrací dotaz element.outline2d – fronta-nalezu-2 PK-1). */
export type CmpHole = CmpRing | readonly (readonly number[])[];
export interface CmpShapeIn extends CmpRing {
  readonly holes?: readonly CmpHole[];
}

const ringOf = (h: CmpHole): CmpRing => ('points' in h ? h : { points: h });

/** Úsek hranice: krajní body a číslo hrany vnějšího obrysu (1 = z bodu 1 do bodu 2), u otvoru 0. */
export interface CmpSeg {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly edge: number;
}
export interface CmpShape {
  readonly segs: readonly CmpSeg[];
  readonly box: RefRect;
}

const pt = (p: readonly number[]): Vec2 => ({ x: p[0] ?? 0, y: p[1] ?? 0 });

function ringSegs(r: CmpRing, numbered: boolean): CmpSeg[] {
  const pts = r.points.map(pt);
  return pts.flatMap((a, i) => {
    const b = pts[(i + 1) % pts.length] as Vec2;
    const k = r.bulges?.[i] ?? 0;
    const line =
      k && segOf(a, b, k).arc ? pathPolyline({ points: [a, b], bulges: [k], closed: false }) : [a, b];
    return line.slice(1).map((q, j) => ({ a: line[j] as Vec2, b: q, edge: numbered ? i + 1 : 0 }));
  });
}

/** Obrys jako úseky s číslem hrany a obal. */
export function cmpShape(s: CmpShapeIn): CmpShape {
  const segs = [...ringSegs(s, true), ...(s.holes ?? []).flatMap((h) => ringSegs(ringOf(h), false))];
  const xs = segs.flatMap((g) => [g.a.x, g.b.x]);
  const ys = segs.flatMap((g) => [g.a.y, g.b.y]);
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  return { segs, box };
}

/** Posunutý tvar. */
export function moveShape(s: CmpShape, dx: number, dy: number): CmpShape {
  const m = (p: Vec2) => ({ x: p.x + dx, y: p.y + dy });
  const { x0, y0, x1, y1 } = s.box;
  return {
    segs: s.segs.map((g) => ({ a: m(g.a), b: m(g.b), edge: g.edge })),
    box: { x0: x0 + dx, y0: y0 + dy, x1: x1 + dx, y1: y1 + dy },
  };
}

function segDist(p: Vec2, g: CmpSeg): number {
  const dx = g.b.x - g.a.x;
  const dy = g.b.y - g.a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - g.a.x) * dx + (p.y - g.a.y) * dy) / l2)) : 0;
  return dist(p, { x: g.a.x + t * dx, y: g.a.y + t * dy });
}

/** Vzorky hranice: vrcholy a body nejvýš po 10 mm, s číslem hrany. */
function samples(s: CmpShape): { p: Vec2; edge: number }[] {
  return s.segs.flatMap((g) => {
    const n = Math.min(200, Math.max(1, Math.ceil(dist(g.a, g.b) / 10)));
    return Array.from({ length: n }, (_, i) => ({
      p: { x: g.a.x + ((g.b.x - g.a.x) * i) / n, y: g.a.y + ((g.b.y - g.a.y) * i) / n },
      edge: g.edge,
    }));
  });
}

/** Nejbližší úsek k bodu: vzdálenost a číslo hrany. */
function nearest(p: Vec2, s: CmpShape): { d: number; edge: number } {
  let best = { d: Infinity, edge: 0 };
  for (const g of s.segs) {
    const d = segDist(p, g);
    if (d < best.d) best = { d, edge: g.edge };
  }
  return best;
}

/** Největší odchylka hran a číslo hrany výkresu, kde nastala. */
export function maxDeviation(model: CmpShape, drawing: CmpShape): { dev: number; edge: number } {
  let worst = { dev: 0, edge: 0 };
  for (const s of samples(model)) {
    const n = nearest(s.p, drawing);
    if (n.d > worst.dev) worst = { dev: n.d, edge: n.edge };
  }
  for (const s of samples(drawing)) {
    const n = nearest(s.p, model);
    if (n.d > worst.dev) worst = { dev: n.d, edge: s.edge };
  }
  return worst;
}
