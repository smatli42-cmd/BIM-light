// Viditelné části vyznačených hran sítě v pohledu (navrh-3d-tvary 5.3): hrana se promítne, ořízne hloubkou
// pohledu a zůstane tam, kde před ní neleží vlastní povrch tělesa. Zákryt se zkouší po krátkých úsecích a místo
// změny se dohledá půlením. Úsek, který leží na siluetě, kreslí už silueta – vynechá se.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { foldLines } from './fold-lines.ts';
import type { RayDepth } from './ray-depth.ts';
import { at, type DepthRange, type MeshView, type TriMesh } from './types.ts';

/** Povrch blíž než hrana o tolik (mm) ji zakryje. */
const TOL = 0.5;
/** Krok zkoušení (mm) a počet půlení. */
const STEP = 8;
const HALVINGS = 7;
/** Hrana do této vzdálenosti (mm) od siluety splývá se siluetou. */
const ON_OUTLINE = 0.3;

interface Q {
  readonly p: Vec2;
  readonly d: number;
}

const lerp = (a: Q, b: Q, t: number): Q => ({
  p: { x: a.p.x + (b.p.x - a.p.x) * t, y: a.p.y + (b.p.y - a.p.y) * t },
  d: a.d + (b.d - a.d) * t,
});

/** Úsečka oříznutá do vrstvy hloubky; null = celá mimo. */
function inRange(a: Q, b: Q, r: DepthRange): [Q, Q] | null {
  const [lo, hi] = [Math.min(a.d, b.d), Math.max(a.d, b.d)];
  if (hi < r.near || lo > r.far) return null;
  if (lo >= r.near && hi <= r.far) return [a, b];
  const t = (d: number) => Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d)));
  const ts = [t(Math.max(lo, r.near)), t(Math.min(hi, r.far))].sort((x, y) => x - y);
  return [lerp(a, b, at(ts, 0)), lerp(a, b, at(ts, 1))];
}

function distTo(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

const onOutline = (p: Vec2, outline: readonly PlanePolygon[]): boolean =>
  outline.some((o) =>
    [o.outer, ...o.holes].some((r) => r.some((a, i) => distTo(p, a, at(r, (i + 1) % r.length)) < ON_OUTLINE)),
  );

/** Úseky [od, do] úsečky, kde platí `ok` (změna dohledaná půlením). */
function shownParts(n: number, ok: (t: number) => boolean): [number, number][] {
  const mid = Array.from({ length: n }, (_, i) => ok((i + 0.5) / n));
  const change = (i: number) => {
    let [lo, hi] = [(i - 0.5) / n, (i + 0.5) / n];
    const before = at(mid, i - 1);
    for (let k = 0; k < HALVINGS; k++) {
      const t = (lo + hi) / 2;
      if (ok(t) === before) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  };
  const out: [number, number][] = [];
  let from = mid[0] ? 0 : -1;
  for (let i = 1; i < n; i++) {
    if (at(mid, i) === at(mid, i - 1)) continue;
    const t = change(i);
    if (from >= 0) out.push([from, t]);
    from = at(mid, i) ? t : -1;
  }
  if (from >= 0) out.push([from, 1]);
  return out;
}

const same = (a: Vec2 | undefined, b: Vec2) => !!a && Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;
const keyOf = (a: Vec2, b: Vec2) => {
  const r = (v: number) => Math.round(v * 10);
  const [p, q] = [`${r(a.x)},${r(a.y)}`, `${r(b.x)},${r(b.y)}`];
  return p < q ? `${p}|${q}` : `${q}|${p}`;
};

/** Viditelné vyznačené hrany (a obrys záhybů uvnitř siluety) jako lomené čáry v rovině kresby. */
export function visibleEdges(
  m: TriMesh,
  view: MeshView,
  ray: RayDepth,
  range: DepthRange,
  outline: readonly PlanePolygon[],
): Vec2[][] {
  const lines = markedLines(m, view, ray, range, outline);
  return m.folds ? [...lines, ...foldLines(m, view, ray, range, outline, lines)] : lines;
}

function markedLines(
  m: TriMesh,
  view: MeshView,
  ray: RayDepth,
  range: DepthRange,
  outline: readonly PlanePolygon[],
): Vec2[][] {
  const out: Vec2[][] = [];
  const seen = new Set<string>();
  const all = m.edges.map((line) => line.map((i) => at(m.points, i)));
  for (const line of m.seams ? [...all, ...m.seams] : all) {
    let run: Vec2[] | null = null;
    const pts = line.map((p): Q => ({ p: view.flat(p), d: view.depth(p) }));
    for (let i = 0; i + 1 < pts.length; i++) {
      const seg = inRange(at(pts, i), at(pts, i + 1), range);
      if (!seg) continue;
      const [a, b] = seg;
      const len = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y);
      // Přední a zadní polovina vodorovné kružnice se v pohledu kryjí – celá viditelná se kreslí jednou.
      if (len < 0.01 || seen.has(keyOf(a.p, b.p))) continue;
      const parts = shownParts(Math.max(1, Math.ceil(len / STEP)), (t) => {
        const q = lerp(a, b, t);
        const d = ray(q.p);
        return (d === null || d >= q.d - TOL) && !onOutline(q.p, outline);
      });
      if (parts[0]?.[0] === 0 && parts[0][1] === 1) seen.add(keyOf(a.p, b.p));
      for (const [t0, t1] of parts) {
        const [p, q] = [lerp(a, b, t0).p, lerp(a, b, t1).p];
        if (run && same(run.at(-1), p)) run.push(q);
        else out.push((run = [p, q]));
      }
    }
  }
  return out;
}
