// Trasa zábradlí po okraji kostry schodiště (nález K1a-1; navrh-schodiste-2 část 2.2, 5.2): u stopy po zónách
// jde po okraji každého ramene (body hran stupňů na té straně, výška = přední hrana stupně z kostry, vlastní
// výšky stupňů platí – K1a-2) a mezi rameny po obrysu podesty na téže straně (levá strana: stupně vpravo od
// trasy). Ramena různé šířky, zrcadlo U i podesta se zubem tak sedí na okrajích. Zalomení šikmá → vodorovná
// jako u trasy z osy (stair-side.ts): o jeden stupeň před první podstupnicí, když tam podesta pokračuje rovně.
import type { Vec3 } from '../covering/frame.ts';
import { cross, dist, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import type { StairGeometry } from '../stair/geometry.ts';
import { treadTop } from '../stair/run-steps.ts';
import { offsetRim } from './offset.ts';
import type { RailingSide } from './types.ts';

const TOL = 0.5;
/** Tolik mm vedle leží totéž místo na další otáčce vřetena (lomená čára místo oblouku). */
const NEAR = 5;

/**
 * Délka po lomené čáře k bodu (průmět na nejbližší úsek); čára, která se vrací po sobě (vnitřní okraj U bez
 * zrcadla, vřeteno přes 360°), má v témže místě víc délek – bere se první od `from` dál (RS-12).
 */
function stationOn(line: readonly Vec2[], p: Vec2, from: number): number {
  const hits: { d: number; s: number }[] = [];
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as Vec2, line[i] as Vec2];
    const L = dist(a, b);
    const t = L > 1e-9 ? Math.max(0, Math.min(L, dot(sub(p, a), sub(b, a)) / L)) : 0;
    const q = L > 1e-9 ? { x: a.x + ((b.x - a.x) * t) / L, y: a.y + ((b.y - a.y) * t) / L } : a;
    if (acc + t >= from - TOL) hits.push({ d: dist(p, q), s: acc + t });
    acc += L;
  }
  const best = Math.min(...hits.map((h) => h.d));
  // První dost blízký úsek a od něj dál, dokud se čára k bodu přibližuje.
  let i = hits.findIndex((h) => h.d < best + NEAR);
  if (i < 0) return 0;
  while (i + 1 < hits.length && (hits[i + 1] as { d: number }).d < (hits[i] as { d: number }).d - 1e-6) i++;
  return (hits[i] as { s: number }).s;
}

/** Vrcholy lomené čáry mezi délkami sa a sb (bez krajních). */
function verticesBetween(line: readonly Vec2[], sa: number, sb: number): { p: Vec2; s: number }[] {
  const out: { p: Vec2; s: number }[] = [];
  let acc = 0;
  for (let i = 1; i < line.length - 1; i++) {
    acc += dist(line[i - 1] as Vec2, line[i] as Vec2);
    if (acc > sa + TOL && acc < sb - TOL) out.push({ p: line[i] as Vec2, s: acc });
  }
  return out;
}

function onSeg(p: Vec2, a: Vec2, b: Vec2): boolean {
  const d = sub(b, a);
  const L = Math.hypot(d.x, d.y);
  if (L < 1e-9) return dist(p, a) < TOL;
  const t = dot(sub(p, a), d) / L;
  return Math.abs(cross(d, sub(p, a))) / L < TOL && t > -TOL && t < L + TOL;
}

/** Body obrysu od a do b; `ccw` = proti směru hodinových ručiček (vnitřek obrysu vlevo od trasy). */
export function outlineBetween(o: readonly Vec2[], a: Vec2, b: Vec2, ccw: boolean): Vec2[] {
  const n = o.length;
  const at = (i: number) => o[((i % n) + n) % n] as Vec2;
  const edge = (p: Vec2) => o.findIndex((q, i) => onSeg(p, q, at(i + 1)));
  const [ia, ib] = [edge(a), edge(b)];
  if (ia < 0 || ib < 0) return [a, b];
  const fwd = ccw === signedArea(o) > 0;
  const t = (p: Vec2, i: number) => dot(sub(p, at(i)), sub(at(i + 1), at(i)));
  if (ia === ib && (fwd ? t(a, ia) <= t(b, ia) : t(a, ia) >= t(b, ia))) return [a, b];
  const out = [a];
  for (let k = fwd ? ia + 1 : ia, i = 0; i <= n; i++, k += fwd ? 1 : -1) {
    out.push(at(k));
    if (((k % n) + n) % n === (fwd ? ib : (ib + 1) % n)) break;
  }
  return [...out, b];
}

/** Trasa bez opakovaných bodů a bez bodů v přímce se sousedy (ve 3D). */
function simplify(pts: readonly Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.hypot(last.x - p.x, last.y - p.y, last.z - p.z) < 0.01) continue;
    const prev = out[out.length - 2];
    if (last && prev) {
      const u = { x: last.x - prev.x, y: last.y - prev.y, z: last.z - prev.z };
      const v = { x: p.x - last.x, y: p.y - last.y, z: p.z - last.z };
      const c = Math.hypot(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x);
      if (c < 1e-3 * Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z) && u.x * v.x + u.y * v.y >= 0)
        out.pop();
    }
    out.push(p);
  }
  return out;
}

/** Posun trasy v půdorysu o `inset` dovnitř; svislé skoky (stejný bod půdorysu) zůstanou. */
function offset3(pts: readonly Vec3[], side: RailingSide, inset: number): Vec3[] {
  if (!inset) return [...pts];
  const flat: Vec2[] = [];
  const idx = pts.map((p) => {
    const last = flat[flat.length - 1];
    if (!last || dist(last, p) > 0.01) flat.push({ x: p.x, y: p.y });
    return flat.length - 1;
  });
  const moved = offsetRim(flat, side, inset);
  // Obrat (dva rohy) obejde první z bodů nad sebou; svislý skok je pak až v druhém rohu.
  return pts.flatMap((p, i) => {
    const corners = moved[idx[i] as number] as Vec2[];
    return (idx[i] === idx[i - 1] ? corners.slice(-1) : corners).map((q) => ({ ...q, z: p.z }));
  });
}

/** Body spodku zábradlí po okraji kostry (souřadnice ±0, z = přední hrany stupňů / nášlap podesty). */
export function edgeSidePath(g: StairGeometry, side: RailingSide, inset: number): Vec3[] {
  const s = side === 'left' ? 0 : 1;
  const pts: Vec3[] = [];
  const push = (p: Vec2, z: number) => pts.push({ x: p.x, y: p.y, z });
  g.layout.runs.forEach((run, i) => {
    const prev = g.layout.runs[i - 1];
    const first = run.edges[0]?.[s];
    const a = prev?.edges[prev.edges.length - 1]?.[s];
    if (prev && first && a) {
      const land = g.layout.landings.find((l) =>
        [a, first].every((p) =>
          l.outline.some((q, k) => onSeg(p, q, l.outline[(k + 1) % l.outline.length] as Vec2)),
        ),
      );
      // Roh obrysu v místě hrany ramene je v trase dvakrát – zalomení níž potřebuje poslední skutečný kus.
      const path = (land ? outlineBetween(land.outline, a, first, side === 'right') : [a, first]).filter(
        (p, k, all) => k === 0 || dist(p, all[k - 1] as Vec2) > TOL,
      );
      const z = land?.z ?? run.zStart;
      path.forEach((p) => push(p, z));
      // Zalomení o stupeň před první podstupnicí, když poslední kus podesty vede ve směru ramene.
      const before = path[path.length - 2];
      const knee = sub(first, mul(run.dir, run.going));
      if (
        before &&
        dot(norm(sub(first, before)), run.dir) > 0.999 &&
        dist(before, first) >= run.going - TOL
      ) {
        pts.pop();
        push(knee, z);
      }
    }
    const rim = s === 0 ? run.left : run.right;
    let sa = 0;
    run.edges.forEach((e, j) => {
      const z = j < run.treads ? treadTop(g, run, j + 1) : run.zEnd;
      const a = run.edges[j - 1]?.[s];
      // Zabíhavá zóna (K1c): lomy okraje mezi hranami stupňů, výška lineárně po okraji.
      if (a && run.winders) {
        const za = pts[pts.length - 1]?.z ?? z;
        const sb = stationOn(rim, e[s], sa);
        for (const v of verticesBetween(rim, sa, sb))
          push(v.p, za + ((z - za) * (v.s - sa)) / Math.max(1e-9, sb - sa));
        sa = sb;
      }
      push(e[s], z);
    });
  });
  return simplify(offset3(simplify(pts), side, inset));
}
