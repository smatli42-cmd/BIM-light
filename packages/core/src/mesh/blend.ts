// Sloučení těles do jednoho pláště se zaobleným spojem (STAV-tvary-3d J): knihovna tělesa sjednotí, podél spojů se
// spočítají klíny zaoblení (koule kutálená po obou plochách, fillet-*.ts) a přidají se k nim.
import { closestOn } from './closest.ts';
import { meshVolume } from './check.ts';
import { compactMesh } from './crease.ts';
import { ballGuess, findBall } from './fillet-ball.ts';
import { seamChains, type SeamChain } from './fillet-seams.ts';
import { filletSolids } from './fillet-solid.ts';
import { stripOf, type CornerBall } from './fillet-stations.ts';
import type { SolidKernel } from './kernel.ts';
import { combineMeshes, markedMesh, type Combined, type CombinedEdge } from './subtract.ts';
import { at, type TriMesh } from './types.ts';
import { dist } from './vec.ts';

/** Odchylka oblouku (mm) a nejkratší čára, která se u spoje kreslí. */
const chord = (r: number) => Math.max(0.05, Math.min(0.3, r * 0.006));
const SPECK = 3;
/** Menší kus u klínu je smítko ze zaokrouhlení (mm³). */
const CRUMB = 1;

export interface Blend {
  readonly mesh: TriMesh;
  /** Pro každý souvislý kus výsledku pořadí těles, ze kterých je složený. */
  readonly parts: readonly (readonly number[])[];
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

/** Souvislé kusy: tělesa v každém z nich. */
function pieces(c: Combined, bodies: number): { readonly parts: number[][]; readonly solid: Combined } {
  const root = Int32Array.from(c.points, (_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (at(root, r) !== r) r = root[r] = at(root, at(root, r));
    return r;
  };
  const t = c.triangles;
  t.forEach((v, i) => (root[find(v)] = find(at(t, i - (i % 3)))));
  const all = new Map<number, { triangles: number[]; from: Set<number> }>();
  for (let i = 0; i < t.length; i += 3) {
    const own = all.get(find(at(t, i))) ?? { triangles: [], from: new Set<number>() };
    all.set(find(at(t, i)), own);
    own.triangles.push(at(t, i), at(t, i + 1), at(t, i + 2));
    own.from.add(at(c.source, i / 3));
  }
  // Dutina nebo smítko mezi klínem a tělesem; dutina samotného tělesa zůstane.
  const gone = new Set<number>();
  const parts: number[][] = [];
  for (const [g, { triangles, from }] of all) {
    const volume = meshVolume({ triangles, points: c.points, edges: [] });
    if (volume < CRUMB && [...from].some((b) => b >= bodies)) gone.add(g);
    else if (volume > 0) parts.push([...from].filter((b) => b < bodies).sort((x, y) => x - y));
  }
  if (!gone.size) return { parts, solid: c };
  const keep = t.filter((_, i) => !gone.has(find(at(t, i - (i % 3)))));
  const source = Array.from(c.source).filter((_, i) => !gone.has(find(at(t, 3 * i))));
  return {
    parts,
    solid: { ...c, triangles: keep, source, edges: c.edges.filter((e) => !gone.has(find(e.a))) },
  };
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
    const { parts, solid } = pieces(plain, bodies.length);
    return { mesh: tidy(solid), parts, tight: [] };
  }
  const near = bodies.map(closestOn);
  const corners = cornerBalls(chains, radius, near);
  const strips = chains.map((c) => ({
    strip: stripOf(c, radius(...c.pair), near, corners),
    ...(c.ends && { ends: [c.ends[0].vertex, c.ends[1].vertex] as const }),
  }));
  const most = Math.max(...chains.map((c) => radius(...c.pair)));
  const n = Math.max(6, Math.ceil(Math.PI / 2 / (2 * Math.acos(1 - chord(most) / most))));
  const fillets = filletSolids(strips, corners, n, near);
  const { parts, solid } = pieces(combineMeshes(kernel, [...bodies, ...fillets], []), bodies.length);
  return {
    mesh: tidy(solid),
    parts,
    tight: strips.flatMap(({ strip }) => (strip.tight ? [strip.pair] : [])),
  };
}
