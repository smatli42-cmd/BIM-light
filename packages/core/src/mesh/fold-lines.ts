// Obrys oblého tělesa uvnitř jeho vlastní siluety (STAV-tvary-3d J 6): kde se povrch odvrací od pozorovatele a za ním
// je vidět vzdálenější kus téhož tělesa (ucho křesla před opěrákem). Čára vede trojúhelníky, ve kterých se vyhlazená
// normála otočí kolmo k pohledu. Kreslí se jen tělesa s `folds` – sloučené díly a přechod po dráze.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { chainEdges, edgeKey } from './crease.ts';
import type { RayDepth } from './ray-depth.ts';
import { cornerNormals } from './shade.ts';
import { at, type DepthRange, type MeshView, type TriMesh } from './types.ts';

/** Normála odkloněná od kolmice k pohledu aspoň o tolik (sinus) už je vidět. */
const TURN = 0.02;
/** Kousek vedle čáry (mm) musí být povrch aspoň o `JUMP` dál, jinak je záhyb příliš mělký. */
const [ASIDE, JUMP] = [1, 6];
/** Čára do této vzdálenosti (mm) od siluety nebo jiné čáry s ní splývá. */
const APART = 2.5;
/** Kratší čáry (mm) se nekreslí; krok zkoušení. */
const [SHORT, STEP] = [12, 6];

/** Bod čáry: průmět, hloubka a směr ven z povrchu v rovině kresby. */
interface FoldPoint {
  readonly p: Vec2;
  readonly d: number;
  readonly out: Vec2;
}

const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const mixed = (a: FoldPoint, b: FoldPoint, t: number): FoldPoint => ({
  p: lerp2(a.p, b.p, t),
  d: a.d + (b.d - a.d) * t,
  out: lerp2(a.out, b.out, t),
});

/** Lomené čáry, na kterých se povrch odvrací od pozorovatele a ohýbá se za sebe. */
function rimLines(m: TriMesh, view: MeshView): FoldPoint[][] {
  const normals = cornerNormals(m);
  const [o, d0] = [view.flat({ x: 0, y: 0, z: 0 }), view.depth({ x: 0, y: 0, z: 0 })];
  // Průmět směru: rozdíl proti počátku (pohled je posun a otočení).
  const facing = normals.map((n) => d0 - view.depth(n));
  const flat = m.points.map(view.flat);
  const depth = m.points.map(view.depth);
  const count = m.points.length;
  const ids = new Map<string, number>();
  const points: FoldPoint[] = [];
  const pairs: [number, number][] = [];
  for (let i = 0; i + 2 < m.triangles.length; i += 3) {
    const f = [0, 1, 2].map((k) => at(facing, i + k) - TURN);
    const front = f.map((v) => v > 0);
    if (front.every((v) => v === front[0])) continue;
    const v = [0, 1, 2].map((k) => at(m.triangles, i + k));
    // Záhyb: přivrácená část je blíž než odvrácená. Obráceně je to dutý kout.
    const mean = (side: boolean) => {
      const own = v.filter((_, k) => front[k] === side).map((p) => at(depth, p));
      return own.reduce((a, b) => a + b, 0) / own.length;
    };
    if (mean(true) >= mean(false)) continue;
    const ends = [0, 1, 2].flatMap((k) => {
      const j = (k + 1) % 3;
      if (front[k] === front[j]) return [];
      const t = at(f, k) / (at(f, k) - at(f, j));
      const [n, q] = [at(normals, i + k), at(normals, i + j)].map((x) => view.flat(x));
      const out = lerp2(n as Vec2, q as Vec2, t);
      const l = Math.hypot(out.x - o.x, out.y - o.y) || 1;
      const p: FoldPoint = {
        p: lerp2(at(flat, at(v, k)), at(flat, at(v, j)), t),
        d: at(depth, at(v, k)) + (at(depth, at(v, j)) - at(depth, at(v, k))) * t,
        out: { x: (out.x - o.x) / l, y: (out.y - o.y) / l },
      };
      const key = `${edgeKey(at(v, k), at(v, j), count)}:${Math.round(p.p.x * 100)},${Math.round(p.p.y * 100)}`;
      const old = ids.get(key);
      if (old !== undefined) return [old];
      ids.set(key, points.length);
      return [points.push(p) - 1];
    });
    if (ends.length === 2 && ends[0] !== ends[1]) pairs.push([at(ends, 0), at(ends, 1)]);
  }
  return chainEdges(pairs).map((l) => l.map((i) => at(points, i)));
}

function distTo(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

const lengthOf = (l: readonly Vec2[]) =>
  l.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - at(l, i).x, p.y - at(l, i).y), 0);

/** Viditelné obrysy uvnitř siluety; `drawn` = čáry, které se kreslí i bez nich. */
export function foldLines(
  m: TriMesh,
  view: MeshView,
  ray: RayDepth,
  range: DepthRange,
  outline: readonly PlanePolygon[],
  drawn: readonly (readonly Vec2[])[],
): Vec2[][] {
  const known = [...outline.flatMap((o) => [o.outer, ...o.holes].map((r) => [...r, at(r, 0)])), ...drawn];
  const merges = (p: Vec2) =>
    known.some((l) => l.some((b, i) => i > 0 && distTo(p, at(l, i - 1), b) < APART));
  const shown = ({ p, d, out }: FoldPoint) => {
    if (d < range.near || d > range.far) return false;
    const behind = ray({ x: p.x + out.x * ASIDE, y: p.y + out.y * ASIDE });
    return behind !== null && behind > d + JUMP && !merges(p);
  };
  const lines: Vec2[][] = [];
  for (const line of rimLines(m, view)) {
    let run: Vec2[] | null = null;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [at(line, i), at(line, i + 1)];
      const n = Math.max(1, Math.ceil(Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y) / STEP));
      for (let k = 0; k < n; k++) {
        if (!shown(mixed(a, b, (k + 0.5) / n))) run = null;
        else if (run) run.push(mixed(a, b, (k + 1) / n).p);
        else lines.push((run = [mixed(a, b, k / n).p, mixed(a, b, (k + 1) / n).p]));
      }
    }
  }
  return lines.filter((l) => lengthOf(l) >= SHORT);
}
