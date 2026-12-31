// Střecha za řezem a v pohledu (rozhodnutí 19, oprava hlášení uživatele 2026-12-01 – vikýř v řezu): průmět
// celých těles vrstev roviny (solids.ts, i s otvory ve střeše) na rovinu výkresu, ne jen horního líce.
// Rovina viděná z boku (od štítu, okraj otvoru vikýře) má horní líc v průmětu jen čárou – bez těles by se
// střecha za řezem nenakreslila vůbec a krokve pod ní by „visely“ ve vzduchu. Jen výpočet.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import { isSlit } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { DepthPoint } from '../section/body-depth.ts';
import { solidTriangles, type RoofSolid } from './solids.ts';

interface FramePoint {
  readonly u: number;
  readonly d: number;
  readonly z: number;
}

const at = (f: SectionFrame, p: Vec3): FramePoint => ({ ...toFrame(f, p), z: p.z });

/**
 * Ořízne mnohoúhelník (u, d, z) polorovinou k ≥ lim (sign 1) nebo k ≤ lim (sign −1), k = hloubka d nebo
 * poloha u po výkrese. Ořez podle u (kraje čáry řezu) – ne přimáčknutí na kraj, to dávalo šikmé čáry střechy
 * přes celý pohled (připomínka uživatele 2026-12-12).
 */
function clip(poly: readonly FramePoint[], k: 'u' | 'd', lim: number, sign: 1 | -1): FramePoint[] {
  const out: FramePoint[] = [];
  const inside = (p: FramePoint) => sign * (p[k] - lim) >= 0;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as FramePoint;
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) {
      const t = (lim - a[k]) / (b[k] - a[k]);
      out.push({ u: a.u + (b.u - a.u) * t, d: a.d + (b.d - a.d) * t, z: a.z + (b.z - a.z) * t });
    }
  });
  return out;
}

/**
 * Zaokrouhlení průmětu na 0,001 mm (revize 47-1): dva body lišící se o 5·10⁻¹³ mm knihovna na sjednocení
 * mnohoúhelníků neunese; na výkrese je tisícina milimetru neviditelná.
 */
const snap = (v: number) => Math.round(v * 1000) / 1000;

/** Obrys těles v průmětu (u, z) v hloubce d0 … far, nejbližší hloubka a plošky těles; null = za řezem nic není. */
export function solidsSilhouette(
  f: SectionFrame,
  part: SectionPart,
  solids: readonly Pick<RoofSolid, 'bottom' | 'top'>[],
): { shapes: PlanePolygon[]; depth: number; faces: DepthPoint[][] } | null {
  const far = part.d0 + (Number.isFinite(f.depth) ? (f.depth as number) : 1e7);
  const faces: DepthPoint[][] = [];
  let depth = Infinity;
  for (const s of solids)
    for (const tri of solidTriangles(s)) {
      const local = tri.map((p) => at(f, p));
      const inD = clip(clip(local, 'd', part.d0, 1), 'd', far, -1);
      const near = clip(clip(inD, 'u', part.u0, 1), 'u', part.u1, -1);
      if (near.length < 3) continue;
      depth = Math.min(depth, ...near.map((p) => p.d - part.d0));
      faces.push(near.map((p) => ({ x: snap(p.u), y: snap(p.z), d: p.d - part.d0 })));
    }
  if (!faces.length) return null;
  // Díra bez šířky je jen zaokrouhlení na styku dvou vrstev – kreslila by se jako druhá čára.
  const shapes = unionRings(faces.map((r) => r.map(({ x, y }): Vec2 => ({ x, y })))).map((p) => ({
    outer: p.outer,
    holes: p.holes.filter((h) => !isSlit(h)),
  }));
  return shapes.length ? { shapes, depth: Math.max(0, depth), faces } : null;
}
