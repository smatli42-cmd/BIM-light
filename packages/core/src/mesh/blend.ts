// Sloučení těles do jednoho pláště se zaobleným spojem (STAV-tvary-3d J): knihovna tělesa sjednotí, podél spojů se
// spočítají klíny zaoblení (koule kutálená po obou plochách, fillet-*.ts) a přidají se k nim.
import { closestOn } from './closest.ts';
import { meshVolume } from './check.ts';
import { compactMesh } from './crease.ts';
import { ballGuess, findBall } from './fillet-ball.ts';
import { seamChains, type SeamChain } from './fillet-seams.ts';
import { filletSolids, type Fillet } from './fillet-solid.ts';
import type { CornerBall } from './fillet-ends.ts';
import { stripOf } from './fillet-stations.ts';
import type { SolidKernel } from './kernel.ts';
import { combineMeshes, markedMesh, marksOf, type Combined, type CombinedEdge } from './subtract.ts';
import { insideTest } from './inside.ts';
import { at, type TriMesh } from './types.ts';
import { dist } from './vec.ts';

/** Odchylka oblouku (mm) a nejkratší čára, která se u spoje kreslí. */
const chord = (r: number) => Math.max(0.05, Math.min(0.3, r * 0.006));
const SPECK = 3;
/** Menší kus u klínu je smítko ze zaokrouhlení (mm³). */
const CRUMB = 10;

export interface Blend {
  /** Souvislé kusy výsledku: síť a pořadí těles, ze kterých je kus složený. */
  readonly pieces: readonly { readonly mesh: TriMesh; readonly from: readonly number[] }[];
  /** Dvojice těles, mezi které se koule o zadaném poloměru nevešla. */
  readonly tight: readonly (readonly [number, number])[];
}

/** Koule v koutech, kde se potkají tři spoje se stejným poloměrem. */
function cornerBalls(
  chains: readonly SeamChain[],
  radius: (i: number, j: number) => number,
  near: readonly ReturnType<typeof closestOn>[],
): Map<number, CornerBall> {
  const out = new Map<number, CornerBall>();
  for (const c of chains)
    c.ends?.forEach((end, e) => {
      if (!end.trio || out.has(end.vertex)) return;
      const [i, j, k] = end.trio as [number, number, number];
      const r = radius(i, j);
      if (Math.abs(radius(j, k) - r) > 0.01 || Math.abs(radius(i, k) - r) > 0.01) return;
      const normals = end.trio.map((b) => normalAt(chains, end.vertex, b));
      if (normals.some((n) => !n)) return;
      const v = at(c.points, e ? c.points.length - 1 : 0);
      const ball = findBall(ballGuess(v, r, normals as NonNullable<(typeof normals)[0]>[]), r, [
        at(near, i),
        at(near, j),
        at(near, k),
      ]);
      if (ball && dist(ball.c, v) < 5 * r)
        out.set(end.vertex, { ...ball, vertex: end.vertex, trio: end.trio });
    });
  return out;
}

/** Normála povrchu tělesa `body` u konce některé z čar v bodě `vertex`. */
function normalAt(chains: readonly SeamChain[], vertex: number, body: number) {
  for (const { pair, links, ends } of chains) {
    const [side, end] = [pair.indexOf(body), ends?.findIndex((x) => x.vertex === vertex) ?? -1];
    if (side >= 0 && end >= 0) return links.at(end ? -1 : 0)?.n[side];
  }
  return undefined;
}

interface Piece {
  /** Tělesa, ze kterých kus je. */
  readonly from: readonly number[];
  readonly solid: Combined;
}

/** Souvislé kusy výsledku. */
function piecesOf(c: Combined, bodies: number): Piece[] {
  const root = Int32Array.from(c.points, (_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (at(root, r) !== r) r = root[r] = at(root, at(root, r));
    return r;
  };
  const t = c.triangles;
  t.forEach((v, i) => (root[find(v)] = find(at(t, i - (i % 3)))));
  const all = new Map<number, { triangles: number[]; source: number[] }>();
  for (let i = 0; i < t.length; i += 3) {
    const g = find(at(t, i));
    const own = all.get(g) ?? { triangles: [], source: [] };
    all.set(g, own);
    own.triangles.push(at(t, i), at(t, i + 1), at(t, i + 2));
    own.source.push(at(c.source, i / 3));
  }
  const out: Piece[] = [];
  const holes: Combined[] = [];
  for (const [g, { triangles, source }] of all) {
    const volume = meshVolume({ triangles, points: c.points, edges: [] });
    const solid = { ...c, triangles, source, edges: c.edges.filter((e) => find(e.a) === g) };
    // Dutina nebo smítko mezi klínem a tělesem zmizí; dutina samotného tělesa zůstane u prvního kusu, který ji obsahuje.
    if (Math.abs(volume) < CRUMB || (volume < 0 && source.some((b) => b >= bodies))) continue;
    if (volume < 0) holes.push(solid);
    else out.push({ from: [...new Set(source)].filter((b) => b < bodies).sort((x, y) => x - y), solid });
  }
  return holes.reduce(withHole, out);
}

/** Přidá dutinu ke kusu, ve kterém leží. */
function withHole(all: Piece[], hole: Combined): Piece[] {
  const p = at(hole.points, at(hole.triangles, 0));
  const host = all.findIndex(({ solid }) => insideTest({ ...solid, edges: [] })(p.x, p.y, p.z));
  return all.map((x, i) => {
    if (i !== host) return x;
    const { solid: s } = x;
    const [triangles, source] = [
      [...s.triangles, ...hole.triangles],
      [...Array.from(s.source), ...Array.from(hole.source)],
    ];
    return { ...x, solid: { ...s, triangles, source, edges: [...s.edges, ...hole.edges] } };
  });
}

/**
 * Klín k tělesům, mezi kterými leží, přiléhá plynule: zlom jejich plošek je jen nepřesnost a čára tam není. Zůstane,
 * když spoj leží na hraně tělesa (zaoblení vyšší než stěna).
 */
function realEdges(c: Combined, bodies: readonly TriMesh[], fillets: readonly Fillet[]): CombinedEdge[] {
  const marks = new Map<number, ReturnType<typeof marksOf>>();
  return c.edges.filter(({ a, b, kind, seam }) => {
    if (!seam || kind === 'none') return true;
    const [i, f] = [Math.min(...seam), Math.max(...seam) - bodies.length];
    if (!fillets[f]?.on.has(i)) return true;
    const own = marks.get(i) ?? marksOf(at(bodies, i));
    marks.set(i, own);
    return own(at(c.points, a), at(c.points, b)) !== 'none';
  });
}

/** Drobné čáry u spoje (kratší než `SPECK`) se nekreslí. */
function withoutSpecks(c: Combined): CombinedEdge[] {
  const around = new Map<number, CombinedEdge[]>();
  const drawn = c.edges.filter((e) => e.kind !== 'none');
  for (const e of drawn) for (const v of [e.a, e.b]) around.set(v, [...(around.get(v) ?? []), e]);
  const size = (e: CombinedEdge) => {
    const [seen, queue] = [new Set([e]), [e]];
    let sum = 0;
    for (let x = queue.pop(); x && sum < SPECK; x = queue.pop()) {
      sum += dist(at(c.points, x.a), at(c.points, x.b));
      for (const y of [...(around.get(x.a) ?? []), ...(around.get(x.b) ?? [])])
        if (!seen.has(y)) queue.push((seen.add(y), y));
    }
    return sum;
  };
  return drawn.filter((e) => !e.seam || size(e) >= SPECK);
}

/** Vynechá nepoužité body a přečísluje hrany. */
function tidy(c: Combined): TriMesh {
  const m = markedMesh(c.points, c.triangles, withoutSpecks(c));
  const ids = new Map<number, number>();
  const { points, triangles } = compactMesh(m.points, m.triangles);
  c.triangles.forEach((v, i) => ids.set(v, at(triangles, i)));
  return { ...m, points, triangles, edges: m.edges.map((l) => l.map((v) => ids.get(v) as number)) };
}

/** Pruhy všech spojů; kout, do kterého některý z pruhů nedošel, se zruší a pruhy končí v pokosu. */
function allStrips(
  chains: readonly SeamChain[],
  radius: (i: number, j: number) => number,
  near: readonly ReturnType<typeof closestOn>[],
  corners: Map<number, CornerBall>,
) {
  for (;;) {
    const strips = chains.map((c) => ({
      strip: stripOf(c, radius(...c.pair), near, corners),
      ...(c.ends && { ends: [c.ends[0].vertex, c.ends[1].vertex] as const }),
    }));
    const reached = strips.flatMap(({ strip, ends }) =>
      strip.sections.length < 2
        ? []
        : strip.sections.flatMap((x) => (ends && x.corner !== undefined ? ends[x.corner] : [])),
    );
    const lost = [...corners.keys()].filter((v) => reached.filter((x) => x === v).length !== 3);
    if (!lost.length) return strips;
    for (const v of lost) corners.delete(v);
  }
}

const finished = (c: Combined, bodies: number) =>
  piecesOf(c, bodies).map(({ from, solid }) => ({ from, mesh: tidy(solid) }));

/**
 * Sjednotí tělesa a spoje zaoblí; `radius` = poloměr spoje dvou těles (0 = ostrý). Neplatná síť = výjimka knihovny.
 */
export function blendMeshes(
  kernel: SolidKernel,
  bodies: readonly TriMesh[],
  radius: (i: number, j: number) => number,
): Blend {
  const plain = combineMeshes(kernel, bodies, []);
  const chains = seamChains(plain, (i, j) => radius(i, j) > 0);
  if (!chains.length) {
    return { pieces: finished(plain, bodies.length), tight: [] };
  }
  const near = bodies.map(closestOn);
  const corners = cornerBalls(chains, radius, near);
  const strips = allStrips(chains, radius, near, corners);
  const most = Math.max(...chains.map((c) => radius(...c.pair)));
  const n = Math.max(6, Math.ceil(Math.PI / 2 / (2 * Math.acos(1 - chord(most) / most))));
  const fillets = filletSolids(strips, corners, n, near);
  const all = combineMeshes(kernel, [...bodies, ...fillets.map((f) => f.mesh)], []);
  return {
    pieces: finished({ ...all, edges: realEdges(all, bodies, fillets) }, bodies.length),
    tight: strips.flatMap(({ strip }) => (strip.tight ? [strip.pair] : [])),
  };
}
