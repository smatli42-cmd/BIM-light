// Ořez tělesa vrstvy (spodní a horní plocha se stejným počtem vrcholů – roof/solids.ts) poloprostorem.
// Bez prostorových booleovských operací: obě plochy se oříznou stejně (Sutherland–Hodgman), o tom, který
// vrchol zůstane, rozhoduje průměr vzdáleností spodního a horního vrcholu, nové vrcholy leží přesně
// na rovině ořezu na hraně spodní i horní plochy. Počet vrcholů obou ploch tak zůstane stejný.
import type { Vec3 } from '../covering/frame.ts';
import type { HalfSpace } from './joint.ts';

export interface LayerPrism {
  readonly bottom: readonly Vec3[];
  readonly top: readonly Vec3[];
}

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

function onPlane(p: Vec3, q: Vec3, sp: number, sq: number): Vec3 {
  const t = Math.abs(sp - sq) < 1e-12 ? 0.5 : sp / (sp - sq);
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
}

/** Část tělesa v poloprostoru h; null = celé venku. */
export function clipPrism(s: LayerPrism, h: HalfSpace): LayerPrism | null {
  const n = s.bottom.length;
  const sb = s.bottom.map((p) => dot3(h.n, p) - h.k);
  const st = s.top.map((p) => dot3(h.n, p) - h.k);
  const tol = -0.01;
  if (sb.every((v) => v >= tol) && st.every((v) => v >= tol)) return s;
  if (sb.every((v) => v < tol) && st.every((v) => v < tol)) return null;
  const mid = sb.map((v, i) => (v + (st[i] as number)) / 2);
  const bottom: Vec3[] = [];
  const top: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [mi, mj] = [mid[i] as number, mid[j] as number];
    if (mi >= 0) {
      bottom.push(s.bottom[i] as Vec3);
      top.push(s.top[i] as Vec3);
    }
    if (mi >= 0 !== mj >= 0) {
      bottom.push(onPlane(s.bottom[i] as Vec3, s.bottom[j] as Vec3, sb[i] as number, sb[j] as number));
      top.push(onPlane(s.top[i] as Vec3, s.top[j] as Vec3, st[i] as number, st[j] as number));
    }
  }
  return bottom.length >= 3 ? { bottom, top } : null;
}

/** Ořez několika poloprostory za sebou. */
export function clipPrismAll(s: LayerPrism, hs: readonly HalfSpace[]): LayerPrism | null {
  let cur: LayerPrism | null = s;
  for (const h of hs) if (cur) cur = clipPrism(cur, h);
  return cur;
}

/**
 * Přesný ořez poloprostorem: v místě, kde rovina ořezu protne svislou hranu tělesa, se těleso rozdělí po výšce, takže
 * v každém dílu leží spodní i horní konec hrany na stejné straně roviny.
 */
export function clipPrismExact(s: LayerPrism, h: HalfSpace): LayerPrism[] {
  const ts = s.bottom.flatMap((p, i) => {
    const [a, b] = [dot3(h.n, p) - h.k, dot3(h.n, s.top[i] as Vec3) - h.k];
    return a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > 0.01 ? [a / (a - b)] : [];
  });
  const cuts = [0, ...ts, 1].sort((a, b) => a - b).filter((t, i, all) => !i || t - (all[i - 1] ?? 0) > 1e-4);
  const at = (t: number): Vec3[] =>
    s.bottom.map((p, i) => {
      const q = s.top[i] as Vec3;
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
    });
  return cuts.slice(1).flatMap((t, i) => clipPrism({ bottom: at(cuts[i] ?? 0), top: at(t) }, h) ?? []);
}

/** Přesný ořez několika poloprostory za sebou; prázdné = celé venku. */
export const clipPrismExactAll = (s: LayerPrism, hs: readonly HalfSpace[]): LayerPrism[] =>
  hs.reduce<LayerPrism[]>((ps, h) => ps.flatMap((p) => clipPrismExact(p, h)), [s]);
