// Obrys pro odpověď (navrh-pdf-podklad PM3): body zaokrouhlené, oblouky se středem a poloměrem pro čtení,
// v rámci pohledu ve skutečných mm. Obrys jako vstup příkazu (odkaz $sheet) = { points, bulges, holes }.
// Natočení i měřítko vyboulení nemění (oblouk zůstane obloukem se stejným úhlem).
import { pathPolyline, segOf } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { boxOf } from './bbox.ts';
import { framePoint, type RefFrame } from './frame.ts';
import type { RefOutline, RefRing } from './outlines.ts';

/** Obrys jako vstup příkazu (ContourIn): body v mm, vyboulení, otvory. */
export interface RefContour {
  readonly points: readonly Vec2[];
  readonly bulges: readonly number[];
  readonly holes?: readonly { readonly points: readonly Vec2[]; readonly bulges: readonly number[] }[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

/** Obrys v rámci; bez rámce beze změny. */
export function frameRing(f: RefFrame | undefined, r: RefRing): RefRing {
  return f ? { points: r.points.map((p) => framePoint(f, p)), bulges: r.bulges } : r;
}

/** Obrys (s otvory) jako vstup příkazu, v rámci. */
export function outlineContour(o: RefOutline, f?: RefFrame): RefContour {
  const ring = (r: RefRing) => {
    const x = frameRing(f, r);
    return { points: x.points.map((p) => ({ x: r2(p.x), y: r2(p.y) })), bulges: x.bulges.map(r5) };
  };
  return { ...ring(o.ring), ...(o.holes.length ? { holes: o.holes.map(ring) } : {}) };
}

/** Oblouky obrysu: index úseku, střed a poloměr (pro čtení – „oblouk R 1000“). */
function ringArcs(r: RefRing) {
  return r.points.flatMap((p, i) => {
    const s = segOf(p, r.points[(i + 1) % r.points.length] as Vec2, r.bulges[i] ?? 0);
    if (!s.arc) return [];
    const { center, radius, sweep } = s.arc;
    return [{ seg: i, c: [r2(center.x), r2(center.y)], r: r2(radius), sweep: r2((sweep * 180) / Math.PI) }];
  });
}

/** Obrys pro odpověď nástroje: id, obsah, obal, body, vyboulení, oblouky, otvory, zdrojové položky. */
export function outlineOut(o: RefOutline, f?: RefFrame) {
  const c = outlineContour(o, f);
  const k = f ? f.scale * f.scale : 1;
  const box = boxOf(pathPolyline({ points: [...c.points], bulges: [...c.bulges], closed: true }, 5));
  const arcs = ringArcs(c);
  return {
    id: o.id,
    area: r2(o.area * k),
    box: { x0: r2(box.x0), y0: r2(box.y0), x1: r2(box.x1), y1: r2(box.y1) },
    points: c.points.map((p) => [p.x, p.y]),
    bulges: c.bulges,
    ...(arcs.length ? { arcs } : {}),
    ...(c.holes
      ? { holes: c.holes.map((h) => ({ points: h.points.map((p) => [p.x, p.y]), bulges: h.bulges })) }
      : {}),
    src: o.src,
    ...(o.hidden ? { hidden: true } : {}),
  };
}
