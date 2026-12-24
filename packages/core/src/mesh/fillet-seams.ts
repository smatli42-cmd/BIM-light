// Spoje sjednocených těles jako čáry (STAV-tvary-3d J): z hran, kde se potkávají povrchy dvou těles, složí lomené čáry
// po dvojicích těles a u jejich konců řekne, co tam je – kout tří těles, nebo společná plocha, kde spoj mizí.
import type { Vec3 } from '../covering/frame.ts';
import { triangleNormals } from './crease.ts';
import type { Combined } from './subtract.ts';
import { at } from './types.ts';
import { cross, dist, dot, len, sub } from './vec.ts';

/** Povrchy svírající méně než tolik se berou jako jedna plocha (kosinus 3°). */
const FLUSH = Math.cos((3 * Math.PI) / 180);
/** Kratší hrany spoje se slijí do bodu (mm). */
const TINY = 0.05;

export interface SeamLink {
  /** Normály povrchu prvního a druhého tělesa dvojice. */
  readonly n: readonly [Vec3, Vec3];
}
export interface SeamEnd {
  readonly vertex: number;
  /** Kout: trojice těles, které se tu potkaly. */
  readonly trio?: readonly number[];
  /** Normála společné plochy, na které spoj končí. */
  readonly face?: Vec3;
}
export interface SeamChain {
  readonly pair: readonly [number, number];
  readonly points: readonly Vec3[];
  /** Úseky mezi body; u uzavřené čáry vede poslední zpátky na začátek a `ends` chybí. */
  readonly links: readonly SeamLink[];
  readonly ends?: readonly [SeamEnd, SeamEnd];
}

interface Seg extends SeamLink {
  readonly a: number;
  readonly b: number;
  readonly pair: readonly [number, number];
}

/** Úseky spojů s jedním bodem místo krátkých hran; `flush` = spoje ve společné ploše. */
function segments(c: Combined, wanted: (i: number, j: number) => boolean) {
  const seams = c.edges.filter((e) => e.seam);
  const root = new Map<number, number>();
  const find = (v: number): number => {
    const r = root.get(v);
    return r === undefined || r === v ? v : find(r);
  };
  for (const { a, b } of seams)
    if (dist(at(c.points, a), at(c.points, b)) < TINY && find(a) !== find(b)) root.set(find(a), find(b));
  const normals = triangleNormals(c.points, c.triangles);
  const byEdge = trianglesOf(c);
  const live: Seg[] = [];
  const flush = new Map<number, Vec3>();
  for (const { a, b, seam } of seams) {
    const [p, q] = [find(a), find(b)];
    if (!seam || p === q) continue;
    const pair: [number, number] = seam[0] < seam[1] ? [seam[0], seam[1]] : [seam[1], seam[0]];
    const n = pair.map((s) => {
      const t = byEdge(a, b).find((i) => at(c.source, i) === s) as number;
      return at(normals, t);
    }) as [Vec3, Vec3];
    if (dot(...n) > FLUSH) flush.set(p, n[0]).set(q, n[0]);
    else if (wanted(...pair)) live.push({ a: p, b: q, pair, n });
  }
  return { live, flush };
}

function trianglesOf(c: Combined): (a: number, b: number) => number[] {
  const n = c.points.length;
  const map = new Map<number, number[]>();
  const key = (a: number, b: number) => Math.min(a, b) * n + Math.max(a, b);
  for (let i = 0; i < c.triangles.length; i++) {
    const k = key(at(c.triangles, i), at(c.triangles, i % 3 === 2 ? i - 2 : i + 1));
    const own = map.get(k);
    if (own) own.push(Math.floor(i / 3));
    else map.set(k, [Math.floor(i / 3)]);
  }
  return (a, b) => map.get(key(a, b)) ?? [];
}

/** Čáry spojů, které se mají zaoblit. */
export function seamChains(c: Combined, wanted: (i: number, j: number) => boolean): SeamChain[] {
  const { live, flush } = segments(c, wanted);
  const around = new Map<number, Seg[]>();
  for (const s of live) for (const v of [s.a, s.b]) around.set(v, [...(around.get(v) ?? []), s]);
  const passes = (v: number, s: Seg) => {
    const own = around.get(v) ?? [];
    return own.length === 2 && own.every((x) => x.pair.join() === s.pair.join());
  };
  const endAt = (vertex: number): SeamEnd => {
    const own = around.get(vertex) ?? [];
    const trio = [...new Set(own.flatMap((s) => s.pair))].sort((x, y) => x - y);
    const face = flush.get(vertex);
    if (own.length === 3 && trio.length === 3 && new Set(own.map((s) => s.pair.join())).size === 3)
      return { vertex, trio };
    return { vertex, ...(face && { face }) };
  };
  const used = new Set<Seg>();
  const walk = (first: Seg, from: number): { ids: number[]; links: Seg[] } => {
    const [ids, links] = [[from], [] as Seg[]];
    for (let s: Seg | undefined = first, v = from; s;) {
      used.add(s);
      links.push(s);
      v = s.a === v ? s.b : s.a;
      ids.push(v);
      s = passes(v, s) ? around.get(v)?.find((x) => !used.has(x)) : undefined;
    }
    return { ids, links };
  };
  const out: SeamChain[] = [];
  const keep = (s: Seg, from: number, closed: boolean) => {
    const { ids, links } = walk(s, from);
    const points = (closed ? ids.slice(0, -1) : ids).map((v) => at(c.points, v));
    const ends = [endAt(at(ids, 0)), endAt(at(ids, ids.length - 1))] as const;
    out.push({ pair: s.pair, ...merged(points, links, closed), ...(!closed && { ends }) });
  };
  for (const s of live) for (const v of [s.a, s.b]) if (!used.has(s) && !passes(v, s)) keep(s, v, false);
  for (const s of live) if (!used.has(s)) keep(s, s.a, true);
  return out;
}

/** Vynechá body, které leží na přímce mezi sousedy a povrch se v nich nemění. */
function merged(points: readonly Vec3[], links: readonly SeamLink[], closed: boolean) {
  const keep = points.map((p, i) => {
    if (!closed && (i === 0 || i === points.length - 1)) return true;
    const [a, b] = [at(points, (i || points.length) - 1), at(points, (i + 1) % points.length)];
    const [l, m] = [at(links, (i || links.length) - 1), at(links, i)];
    const [u, v] = [sub(p, a), sub(b, p)];
    const bent = len(cross(u, v)) > 1e-3 * len(u) * len(v) || dot(u, v) < 0;
    return bent || dot(l.n[0], m.n[0]) < 0.99999 || dot(l.n[1], m.n[1]) < 0.99999;
  });
  // Uzavřená čára má aspoň tři rohy, takže nezmizí.
  return {
    points: points.filter((_, i) => keep[i]),
    links: links.filter((_, i) => keep[i]),
  };
}
