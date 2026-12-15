// Šrafa klikem do oblasti (ED3; AutoCAD HATCH › Vybrat body, ostrůvky „Normální“): z čar, oblouků, kružnic
// a křivek kolem bodu se najde nejmenší uzavřená oblast, která bod obsahuje. Čáry se rozdělí v průsečících,
// z nich vznikne rovinný graf a jeho stěny (každá stěna = smyčka úseků s plochou vlevo). Ostrůvky = vnější
// obrysy samostatných útvarů uvnitř oblasti (jen nejvnějšší, uvnitř ostrůvku se nešrafuje).
import {
  dist,
  paramOf,
  pathIntersections,
  pointAt,
  splitPath,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import { draftSignedArea, pathPoints } from './path.ts';
import type { DraftPath } from './types.ts';

interface Edge {
  readonly u: number;
  readonly v: number;
  readonly path: Path;
}

/** Polovina hrany: hrana `e` ve směru u → v (`fwd`) nebo obráceně. */
interface Half {
  readonly e: number;
  readonly fwd: boolean;
}

const rev = (p: Path): Path =>
  p.kind === 'line'
    ? { kind: 'line', start: p.end, end: p.start }
    : { ...p, start: p.end, end: p.start, bulge: -p.bulge };

/** Úseky rozdělené ve všech průsečících s ostatními a v koncích ostatních, které na nich leží. */
function splitAll(segs: readonly Path[], tol: number): Path[] {
  const out: Path[] = [];
  segs.forEach((s, i) => {
    const cuts: Vec2[] = [];
    segs.forEach((o, j) => {
      if (i === j) return;
      cuts.push(...pathIntersections(s, o, tol));
    });
    const ts = cuts
      .map((p) => ({ p, t: paramOf(s, p) }))
      .filter((c) => c.t > 1e-9 && c.t < 1 - 1e-9 && dist(c.p, s.start) > tol && dist(c.p, s.end) > tol)
      .sort((a, b) => a.t - b.t);
    let rest = s;
    for (const c of ts) {
      if (dist(c.p, rest.start) <= tol) continue;
      const [a, b] = splitPath(rest, c.p);
      out.push(a);
      rest = b;
    }
    if (dist(rest.start, rest.end) > tol || rest.kind === 'arc') out.push(rest);
  });
  return out;
}

/** Rovinný graf: vrcholy sloučené do `tol`, hrany bez volných konců (visící čáry oblast neuzavřou). */
function graph(segs: readonly Path[], tol: number): { pts: Vec2[]; edges: Edge[] } {
  const pts: Vec2[] = [];
  const vid = (p: Vec2) => {
    const i = pts.findIndex((q) => dist(p, q) <= tol);
    if (i >= 0) return i;
    pts.push(p);
    return pts.length - 1;
  };
  let edges: Edge[] = segs.map((path) => ({ u: vid(path.start), v: vid(path.end), path }));
  edges = edges.filter((e) => e.u !== e.v || e.path.kind === 'arc');
  for (;;) {
    const deg = new Map<number, number>();
    for (const e of edges) {
      deg.set(e.u, (deg.get(e.u) ?? 0) + 1);
      deg.set(e.v, (deg.get(e.v) ?? 0) + 1);
    }
    const keep = edges.filter((e) => (deg.get(e.u) ?? 0) > 1 && (deg.get(e.v) ?? 0) > 1);
    if (keep.length === edges.length) return { pts, edges };
    edges = keep;
  }
}

const halfPath = (edges: readonly Edge[], h: Half): Path => {
  const p = (edges[h.e] as Edge).path;
  return h.fwd ? p : rev(p);
};
const from = (edges: readonly Edge[], h: Half) => (h.fwd ? (edges[h.e] as Edge).u : (edges[h.e] as Edge).v);
const to = (edges: readonly Edge[], h: Half) => (h.fwd ? (edges[h.e] as Edge).v : (edges[h.e] as Edge).u);

/** Směr odchodu polohrany z vrcholu (bod kousek po křivce – rozliší i tečný oblouk od úsečky). */
function outAngle(p: Path): number {
  const q = pointAt(p, 1e-3);
  return Math.atan2(q.y - p.start.y, q.x - p.start.x);
}

/** Smyčky stěn grafu (stěna vlevo od polohran; vnitřní proti směru hodin, vnější po směru). */
function faces(edges: readonly Edge[]): { cycle: Half[]; comp: number }[] {
  const outs = new Map<number, Half[]>();
  edges.forEach((e, i) => {
    for (const h of [
      { e: i, fwd: true },
      { e: i, fwd: false },
    ]) {
      const v = from(edges, h);
      outs.set(v, [...(outs.get(v) ?? []), h]);
    }
  });
  for (const list of outs.values())
    list.sort((a, b) => outAngle(halfPath(edges, a)) - outAngle(halfPath(edges, b)));
  const comp = components(edges);
  const seen = new Set<string>();
  const key = (h: Half) => `${h.e}${h.fwd ? '+' : '-'}`;
  const out: { cycle: Half[]; comp: number }[] = [];
  edges.forEach((_, i) => {
    for (const start of [
      { e: i, fwd: true },
      { e: i, fwd: false },
    ]) {
      if (seen.has(key(start))) continue;
      const cycle: Half[] = [];
      let h: Half = start;
      for (let guard = 0; guard < 4 * edges.length + 4 && !seen.has(key(h)); guard++) {
        seen.add(key(h));
        cycle.push(h);
        const list = outs.get(to(edges, h)) ?? [];
        const twin = list.findIndex((x) => x.e === h.e && x.fwd !== h.fwd);
        // Další polohrana = nejbližší po směru hodin od dvojčete (stěna zůstává vlevo).
        h = list[(twin - 1 + list.length) % list.length] as Half;
      }
      out.push({ cycle, comp: comp[i] ?? 0 });
    }
  });
  return out;
}

/** Souvislé útvary grafu (číslo útvaru pro každou hranu). */
function components(edges: readonly Edge[]): number[] {
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const r = find(p);
    parent.set(x, r);
    return r;
  };
  for (const e of edges) parent.set(find(e.u), find(e.v));
  return edges.map((e) => find(e.u));
}

const toPath = (edges: readonly Edge[], cycle: readonly Half[]): DraftPath => {
  const ps = cycle.map((h) => halfPath(edges, h));
  return {
    points: ps.map((p) => p.start),
    bulges: ps.map((p) => (p.kind === 'arc' ? p.bulge : 0)),
    closed: true,
  };
};

/** Leží bod uvnitř uzavřené křivky (paprsek)? */
export function insidePath(p: Vec2, path: DraftPath): boolean {
  const pts = pathPoints(path);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i] as Vec2, pts[j] as Vec2];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export interface Region {
  readonly boundary: DraftPath;
  readonly holes: readonly DraftPath[];
}

/** Nejmenší uzavřená oblast z úseků `segs` kolem bodu `p` s ostrůvky; null = bod není v uzavřené oblasti. */
export function regionAt(segs: readonly Path[], p: Vec2, tol = 0.1): Region | null {
  const { edges } = graph(splitAll(segs, tol), tol);
  if (!edges.length) return null;
  const all = faces(edges).map((f) => {
    const path = toPath(edges, f.cycle);
    return { ...f, path, area: draftSignedArea(path) };
  });
  const inner = all.filter((f) => f.area > 1e-6 && insidePath(p, f.path)).sort((a, b) => a.area - b.area);
  const outer = inner[0];
  if (!outer) return null;
  // Vnější obrysy jiných útvarů uvnitř oblasti (po směru hodin = záporná plocha), jen nejvnější.
  const shells = all.filter(
    (f) => f.area < -1e-6 && f.comp !== outer.comp && insidePath(f.path.points[0] as Vec2, outer.path),
  );
  const holes = shells.filter(
    (f) =>
      !shells.some(
        (g) => g !== f && Math.abs(g.area) > Math.abs(f.area) && insidePath(f.path.points[0] as Vec2, g.path),
      ),
  );
  return { boundary: outer.path, holes: holes.map((h) => reversePathCycle(h.path)) };
}

/** Ostrůvek obrácený proti směru hodin (jako obrys). */
function reversePathCycle(p: DraftPath): DraftPath {
  const n = p.points.length;
  const points = Array.from({ length: n }, (_, k) => p.points[(n - k) % n] as Vec2);
  const bulges = Array.from({ length: n }, (_, k) => -(p.bulges[(n - 1 - k + n) % n] ?? 0));
  return { points, bulges, closed: true };
}
