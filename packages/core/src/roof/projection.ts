// Střecha za řezem a v pohledu (rozhodnutí 19, oprava hlášení uživatele 2026-12-01 – vikýř v řezu): průmět
// celých těles vrstev roviny (solids.ts, i s otvory ve střeše) na rovinu výkresu, ne jen horního líce.
// Rovina viděná z boku (od štítu, okraj otvoru vikýře) má horní líc v průmětu jen čárou – bez těles by se
// střecha za řezem nenakreslila vůbec a krokve pod ní by „visely“ ve vzduchu. Jen výpočet.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import { solidTriangles, type RoofSolid } from './solids.ts';

interface FramePoint {
  readonly u: number;
  readonly d: number;
  readonly z: number;
}

const at = (f: SectionFrame, p: Vec3): FramePoint => ({ ...toFrame(f, p), z: p.z });

/** Ořízne mnohoúhelník (u, d, z) polorovinou d ≥ lim (sign 1) nebo d ≤ lim (sign −1). */
function clipD(poly: readonly FramePoint[], lim: number, sign: 1 | -1): FramePoint[] {
  const out: FramePoint[] = [];
  const inside = (p: FramePoint) => sign * (p.d - lim) >= 0;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as FramePoint;
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) {
      const t = (lim - a.d) / (b.d - a.d);
      out.push({ u: a.u + (b.u - a.u) * t, d: lim, z: a.z + (b.z - a.z) * t });
    }
  });
  return out;
}

/**
 * Zaokrouhlení průmětu na 0,001 mm (revize 47-1): dva body lišící se o 5·10⁻¹³ mm knihovna na sjednocení
 * mnohoúhelníků neunese; na výkrese je tisícina milimetru neviditelná.
 */
const snap = (v: number) => Math.round(v * 1000) / 1000;

/** Obrys těles v průmětu (u, z) v hloubce d0 … far a nejbližší hloubka; null = za řezem nic není. */
export function solidsSilhouette(
  f: SectionFrame,
  part: SectionPart,
  solids: readonly Pick<RoofSolid, 'bottom' | 'top'>[],
): { shapes: PlanePolygon[]; depth: number } | null {
  const far = part.d0 + (Number.isFinite(f.depth) ? (f.depth as number) : 1e7);
  const rings: Vec2[][] = [];
  let depth = Infinity;
  for (const s of solids)
    for (const tri of solidTriangles(s)) {
      const local = tri.map((p) => at(f, p));
      const near = clipD(clipD(local, part.d0, 1), far, -1);
      const inPart = near.filter((p) => p.u >= part.u0 - 1e-6 && p.u <= part.u1 + 1e-6);
      if (near.length < 3 || !inPart.length) continue;
      depth = Math.min(depth, ...near.map((p) => p.d - part.d0));
      rings.push(near.map((p) => ({ x: snap(Math.min(part.u1, Math.max(part.u0, p.u))), y: snap(p.z) })));
    }
  if (!rings.length) return null;
  const shapes = unionRings(rings);
  return shapes.length ? { shapes, depth: Math.max(0, depth) } : null;
}
