// Zaoblení zlomu stěny u vnitřního obrysu přechodu (STAV-tvary-3d Z): obrys se nahradí obloukem bod po bodu. Každý
// bod obrysu má skutečný poloměr podle svého zlomu, prstence oblouku proto neleží v rovině.
import { arcPoint, filletSteps, type Uvw } from './loft-wall.ts';
import type { LoftRing } from './loft-mesh.ts';
import { mm } from './loft-sections.ts';
import type { ShapeCtx } from './shape-context.ts';

const at = <T>(a: readonly T[], i: number): T => a[i] as T;
const minus = (a: Uvw, b: Uvw): Uvw => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: Uvw) => Math.hypot(a.x, a.y, a.z);
const along = (p: Uvw, d: Uvw, k: number): Uvw => ({ x: p.x + d.x * k, y: p.y + d.y * k, z: p.z + d.z * k });

/** Prstence oblouku místo prstence `k`; číslo = nejvíc, co se vejde. */
function arcAt(rings: readonly LoftRing[], k: number, r: number): LoftRing[] | number {
  const [a, c, b] = [at(rings, k - 1), at(rings, k), at(rings, k + 1)];
  // Sousední zaoblení si stěnu mezi sebou rozdělí napůl.
  const room = [a, b].map((x) => (x.fillet ? 0.5 : 1));
  let [most, turn] = [Infinity, 0];
  const cols = c.pts.map((p, i) => {
    const [u, v] = [minus(p, at(a.pts, i)), minus(at(b.pts, i), p)];
    const [lu, lv] = [len(u), len(v)];
    if (lu < 1e-6 || lv < 1e-6) return { p, u, v, ku: 0, kv: 0 };
    const angle = Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y + u.z * v.z) / (lu * lv))));
    const t = Math.tan(angle / 2);
    if (t > 1e-6) most = Math.min(most, (lu * at(room, 0)) / t, (lv * at(room, 1)) / t);
    turn = Math.max(turn, angle);
    return { p, u, v, ku: (r * t) / lu, kv: (r * t) / lv };
  });
  if (r > most + 1e-6) return Math.floor(most);
  const n = filletSteps(r, turn);
  return Array.from({ length: n + 1 }, (_, j) => ({
    pts: cols.map(({ p, u, v, ku, kv }) => arcPoint(along(p, u, -ku), p, along(p, v, kv), j / n)),
    ...(j === n && c.edge !== undefined ? { edge: c.edge } : { smooth: true }),
  }));
}

/** Prstence se zaoblenými vnitřními obrysy; null = chyba (nahlášená). */
export function filletRings(rings: readonly LoftRing[], c: ShapeCtx): LoftRing[] | null {
  const out: LoftRing[] = [];
  for (const [k, ring] of rings.entries()) {
    const f = ring.fillet;
    if (!f || f.r < 1e-6 || !k || k === rings.length - 1) {
      out.push(ring);
      continue;
    }
    const arc = arcAt(rings, k, f.r);
    if (typeof arc === 'number') {
      c.issues.push({ path: f.path, message: `zaoblení ${mm(f.r)} mm se nevejde – nejvýš ${arc} mm` });
      return null;
    }
    out.push(...arc);
  }
  return out;
}

/** Obrys v rovině w: každý sloupec bodů protne rovinu zvlášť (oblouky zaoblení v rovině neleží). */
export function ringAt(rings: readonly LoftRing[], w: number): { x: number; y: number }[] {
  const [first, last] = [at(rings, 0), at(rings, rings.length - 1)];
  return first.pts.map((p0, i) => {
    const dir = Math.sign(at(last.pts, i).z - p0.z) || 1;
    let [lo, hi] = [0, rings.length - 1];
    if ((p0.z - w) * dir >= 0) return { x: p0.x, y: p0.y };
    const end = at(last.pts, i);
    if ((end.z - w) * dir <= 0) return { x: end.x, y: end.y };
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((at(at(rings, mid).pts, i).z - w) * dir >= 0) hi = mid;
      else lo = mid;
    }
    const [a, b] = [at(at(rings, lo).pts, i), at(at(rings, hi).pts, i)];
    const t = Math.abs(b.z - a.z) > 1e-9 ? (w - a.z) / (b.z - a.z) : 1;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

/** Výšky, ve kterých se stěna láme (u nerovinných oblouků několik na prstenec), bez výšek blíž než `step`. */
export function levelsOf(rings: readonly LoftRing[], step = 0.5): number[] {
  const n = rings[0]?.pts.length ?? 0;
  const all = rings.flatMap((r) => [0, 1, 2, 3].map((q) => at(r.pts, Math.floor((q * n) / 4)).z));
  const out: number[] = [];
  for (const w of all.sort((a, b) => a - b))
    if (!out.length || w - (out.at(-1) as number) > step) out.push(w);
  return out;
}
