// Deska ploché střechy v řezu (plocha-strecha P1, akceptační list 4): spádová vrstva má proměnnou tloušťku,
// vrstvy nad ní jdou šikmo, vrstvy pod ní rovně. Přímka řezu se rozdělí v místech, kde přechází z jedné rovinné
// plochy spádu do druhé; mezi nimi je každá hranice vrstev přímka, vrstva = mnohoúhelník (u, z) bez svislých
// čar uvnitř. Za řezem: obrys desky do výšky skloněného povrchu (sjednocené průměty rovinných ploch).
import { planePolygon, rect, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { evalLin } from './convex.ts';
import {
  layerBoundsAt,
  layerFaces,
  levelThickness,
  raiseOf,
  slabDrainSurface,
  slabLayerStack,
} from './slab.ts';
import type { SurfaceFace } from './surface.ts';

/** Vrstva desky na jednom úseku přímky řezu: mnohoúhelník (u, z). */
export interface SlopedLayerCut {
  readonly layer: number;
  readonly polygon: readonly Vec2[];
  /** Úsek přímky řezu a výška spodku vrstvy na jeho začátku (pro pás šrafy). */
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly thickness: number;
}

/** Bod přímky řezu v parametru u (úsek roviny, do kterého u patří). */
export function pointAt(f: SectionFrame, u: number): Vec2 {
  const part = f.parts.find((p) => u >= p.u0 - 1e-6 && u <= p.u1 + 1e-6) ?? f.parts[0];
  return atFrame(f, u, part?.d0 ?? 0);
}

/** Zlomy přímky řezu v [u0, u1]: kraje a přechody mezi rovinnými plochami spádu. */
function breaks(f: SectionFrame, faces: readonly SurfaceFace[], u0: number, u1: number): number[] {
  const us = faces.flatMap((fc) => lineIntervals(f, [fc.poly]).flat());
  const inner = us.filter((u) => u > u0 + 1e-3 && u < u1 - 1e-3);
  return [...new Set([u0, ...inner, u1].map((u) => Math.round(u * 1000) / 1000))].sort((a, b) => a - b);
}

/**
 * Řezané vrstvy desky se spádem na úsecích `intervals` (půdorys desky na přímce řezu); null = deska spád
 * nemá (kreslí se jako rovná, section/cut.ts).
 */
export function slopedSlabCut(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  intervals: readonly [number, number][],
): SlopedLayerCut[] | null {
  const s = slabDrainSurface(model, slab);
  if (!s) return null;
  const n = slabLayerStack(model, slab).layers.length;
  const faces = layerFaces(model, slab, s);
  return intervals.flatMap(([u0, u1]) => {
    const us = breaks(f, faces, u0, u1);
    const bounds = us.map((u) => layerBoundsAt(model, slab, pointAt(f, u), s));
    return Array.from({ length: n }, (_, k) => {
      const bottom = us.map((u, i) => ({ x: u, y: bounds[i]?.[k] ?? 0 }));
      const top = us.map((u, i) => ({ x: u, y: bounds[i]?.[k + 1] ?? 0 })).reverse();
      const z0 = bottom[0]?.y ?? 0;
      return { layer: k, polygon: [...bottom, ...top], u0, u1, z0, thickness: (top.at(-1)?.y ?? z0) - z0 };
    });
  });
}

/** Konvexní obal (monotónní řetězec), proti směru hodin. */
function hull(points: readonly Vec2[]): Vec2[] {
  const ps = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (seq: Vec2[]) =>
    seq.reduce<Vec2[]>((h, p) => {
      while (h.length >= 2 && turn(h[h.length - 2] as Vec2, h[h.length - 1] as Vec2, p) <= 1e-9) h.pop();
      return [...h, p];
    }, []);
  const lower = half(ps);
  const upper = half([...ps].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * Obrys desky se spádem za řezem v rozsahu [u0, u1]: rovná část do horního líce v nejnižším místě
 * a průměty rovinných ploch skloněného povrchu. Null = deska spád nemá.
 */
export function slopedSlabSilhouette(
  model: Model,
  slab: Slab,
  f: SectionFrame,
  u0: number,
  u1: number,
): PlanePolygon[] | null {
  const s = slabDrainSurface(model, slab);
  if (!s) return null;
  const lv = slabLevels(model, slab);
  const level = levelThickness(model, slab);
  const faces = layerFaces(model, slab, s).map((fc) => {
    const pts = fc.poly.map((p) => ({ u: toFrame(f, p).u, z: lv.top + raiseOf(evalLin(fc.lin, p), level) }));
    // Průmět konvexní rovinné plochy i s deskou pod ní = konvexní obal bodů povrchu a jejich patek.
    return hull(
      pts.flatMap((p) => [
        { x: p.u, y: p.z },
        { x: p.u, y: lv.bottom },
      ]),
    );
  });
  const clip = (u: number) => Math.min(u1, Math.max(u0, u));
  const base = planePolygon(rect(u0, lv.bottom, u1, lv.top));
  return union(
    base,
    faces.map((ring) => ring.map((p) => ({ x: clip(p.x), y: p.y }))),
  );
}
