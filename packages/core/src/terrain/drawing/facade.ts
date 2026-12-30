// Kudy vede terén v pohledu: u paty nejbližší konstrukce, která z terénu vystupuje (stěna, terasa, schodiště). Za
// nárožím ustoupené části pokračuje podél boční stěny (na výkrese svisle), vedle domu v rovině krajního rohu.
import type { Vec2 } from '../../geometry/index.ts';
import type { Georeference } from '../../model/types.ts';
import type { ProjItem } from '../../section/draw-fills.ts';
import { atFrame, type SectionFrame, type SectionPart } from '../../section/frame.ts';
import { heightAtLocal } from '../height.ts';
import type { Terrain } from '../types.ts';
import { terrainProfile } from './profile.ts';

/** O kolik smí být spodek konstrukce nad terénem, aby u terénu ještě stála; mm. */
const STANDS = 1000;

interface Front {
  readonly z0: number;
  readonly z1: number;
  readonly u0: number;
  readonly u1: number;
  readonly depth: (u: number) => number;
  readonly breaks: readonly number[];
}

/** Konstrukce, u jejichž paty čára terénu vede. */
export function fronts(proj: readonly ProjItem[], stands: (id: string) => boolean): Front[] {
  return proj
    .filter((p) => stands(p.elementId) && !p.at && !p.body)
    .map((p) => {
      const pts = p.shapes.flatMap((s) => s.outer);
      const [xs, ys] = [pts.map((q) => q.x), pts.map((q) => q.y)];
      return {
        z0: Math.min(...ys),
        z1: Math.max(...ys),
        u0: Math.min(...xs),
        u1: Math.max(...xs),
        depth: (u: number) => (p.front ? p.front(u) : p.depth),
        breaks: p.front?.breaks ?? [],
      };
    })
    .filter((x) => x.u1 > x.u0);
}

/** Úsek výkresu s jednou plochou fasády: hloubka na obou koncích. */
export interface FacadeSpan {
  readonly u0: number;
  readonly u1: number;
  readonly d0: number;
  readonly d1: number;
}

/** Hloubka fasády v úseku u0–u1; bez konstrukce null. */
function spanOf(
  list: readonly Front[],
  height: (u: number, d: number) => number | null,
  u0: number,
  u1: number,
) {
  const mid = (u0 + u1) / 2;
  let best: { x: Front; d: number; gap: number } | null = null;
  for (const x of list) {
    if (mid < x.u0 || mid > x.u1) continue;
    const d = x.depth(mid);
    const z = Number.isFinite(d) ? height(mid, d) : null;
    // Konstrukce celá pod terénem čáru nedrží.
    if (z === null || z >= x.z1) continue;
    const gap = Math.max(0, x.z0 - z - STANDS);
    if (!best || gap < best.gap || (gap === best.gap && d < best.d)) best = { x, d, gap };
  }
  if (!best) return null;
  // Těsně uvnitř úseku: na jeho kraji líc skáče do jiné hloubky.
  const e = (u1 - u0) * 1e-3;
  const [a, b] = [best.x.depth(u0 + e), best.x.depth(u1 - e)];
  const slope = Number.isFinite(a) && Number.isFinite(b) ? (b - a) / (u1 - u0 - 2 * e) : 0;
  const at = (u: number) => best.d + slope * (u - mid);
  return { u0, u1, d0: at(u0), d1: at(u1) };
}

/** Úseky fasády přes celou šířku výkresu; bez domu null = terén v rovině pohledu. */
export function facadeSpans(
  part: SectionPart,
  list: readonly Front[],
  height: (u: number, d: number) => number | null,
): FacadeSpan[] | null {
  const us = [part.u0, part.u1, ...list.flatMap((x) => [x.u0, x.u1, ...x.breaks])]
    .filter((u) => u >= part.u0 && u <= part.u1)
    .sort((a, b) => a - b)
    .filter((u, i, all) => !i || u - (all[i - 1] as number) > 0.01);
  const spans = us.slice(1).map((u, i) => spanOf(list, height, us[i] as number, u));
  const known = spans.filter((s) => s !== null);
  if (!known.length) return null;
  // Vedle domu a v mezeře pokračuje hloubka nejbližší fasády.
  return us.slice(1).map((u1, i) => {
    const own = spans[i];
    if (own) return own;
    const u0 = us[i] as number;
    const gap = (s: FacadeSpan) => (s.u0 >= u1 ? s.u0 - u1 : u0 - s.u1);
    const near = known.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    const d = near.u0 >= u1 ? near.d0 : near.d1;
    return { u0, u1, d0: d, d1: d };
  });
}

/** Čáry terénu u paty fasády v souřadnicích výkresu; na nároží svislý úsek. */
export function facadeLines(
  t: Terrain,
  g: Georeference,
  f: SectionFrame,
  part: SectionPart,
  spans: readonly FacadeSpan[] | null,
): Vec2[][] {
  const out: Vec2[][] = [];
  let open: Vec2[] | null = null;
  for (const s of spans ?? [{ u0: part.u0, u1: part.u1, d0: 0, d1: 0 }]) {
    const [a, b] = [atFrame(f, s.u0, part.d0 + s.d0), atFrame(f, s.u1, part.d0 + s.d1)];
    // Šikmá fasáda: průběh se měří po ní, na výkrese podle šířky.
    const k = (s.u1 - s.u0) / Math.hypot(b.x - a.x, b.y - a.y);
    for (const l of terrainProfile(t, g, a, b)) {
      const pts = l.map((p) => ({ x: s.u0 + p.s * k, y: p.z }));
      const [first, last] = [pts[0] as Vec2, pts.at(-1) as Vec2];
      const end = open?.at(-1);
      if (open && end && Math.abs(end.x - first.x) < 0.02)
        open.push(...pts.slice(Math.abs(end.y - first.y) < 0.01 ? 1 : 0));
      else out.push((open = pts));
      if (Math.abs(last.x - s.u1) > 0.02) open = null;
    }
  }
  return out;
}

export const groundAt =
  (t: Terrain, g: Georeference, f: SectionFrame, part: SectionPart) =>
  (u: number, d: number): number | null =>
    heightAtLocal(t, g, atFrame(f, u, part.d0 + d));
