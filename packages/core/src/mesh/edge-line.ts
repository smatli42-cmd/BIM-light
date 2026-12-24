// Čára po vyznačených hranách tělesa (STAV-tvary-3d L): nejkratší cesta od bodu k bodu, nebo celá hrana jedním bodem.
import type { Vec3 } from '../covering/frame.ts';
import { nearOn, simplified, type SurfaceLine } from './surface-path.ts';
import { at, type TriMesh } from './types.ts';
import { dist } from './vec.ts';

/** Síť vyznačených hran: místa a jejich sousedé. */
class EdgeNet {
  readonly points: Vec3[] = [];
  readonly links: Set<number>[] = [];
  private readonly known = new Map<string, number>();

  constructor(m: TriMesh) {
    for (const e of m.edges)
      for (let i = 0; i + 1 < e.length; i++)
        this.link(this.node(at(m.points, at(e, i))), this.node(at(m.points, at(e, i + 1))));
  }
  private node(p: Vec3): number {
    const key = [p.x, p.y, p.z].map((v) => Math.round(v * 100)).join();
    const old = this.known.get(key);
    if (old !== undefined) return old;
    this.known.set(key, this.points.length);
    this.links.push(new Set());
    return this.points.push(p) - 1;
  }
  private link(a: number, b: number): void {
    if (a === b) return;
    this.links[a]?.add(b);
    this.links[b]?.add(a);
  }
  /** Vloží bod do nejbližší hrany; `d` = vzdálenost od ní. */
  insert(p: Vec3): { node: number; d: number } | null {
    let best: { a: number; b: number; q: Vec3; d: number } | null = null;
    this.links.forEach((set, a) => {
      for (const b of set) {
        if (b < a) continue;
        const q = nearOn(p, at(this.points, a), at(this.points, b));
        if (!best || dist(p, q) < best.d) best = { a, b, q, d: dist(p, q) };
      }
    });
    const hit = best as { a: number; b: number; q: Vec3; d: number } | null;
    if (!hit) return null;
    const node = this.node(hit.q);
    if (node !== hit.a && node !== hit.b) {
      this.links[hit.a]?.delete(hit.b);
      this.links[hit.b]?.delete(hit.a);
      this.link(hit.a, node);
      this.link(node, hit.b);
    }
    return { node, d: hit.d };
  }
  /** Nejkratší cesta po hranách; null = nevede. */
  route(from: number, to: number): number[] | null {
    const cost = new Map([[from, 0]]);
    const back = new Map<number, number>();
    const open = new Set([from]);
    while (open.size) {
      const a = [...open].reduce((x, y) => ((cost.get(y) as number) < (cost.get(x) as number) ? y : x));
      if (a === to) break;
      open.delete(a);
      for (const b of at(this.links, a)) {
        const c = (cost.get(a) as number) + dist(at(this.points, a), at(this.points, b));
        if (c >= (cost.get(b) ?? Infinity)) continue;
        cost.set(b, c);
        back.set(b, a);
        open.add(b);
      }
    }
    if (!cost.has(to)) return null;
    const out = [to];
    while (at(out, 0) !== from) out.unshift(back.get(at(out, 0)) as number);
    return out;
  }
  /** Celá hrana, na které leží místo: jde dál, dokud se nerozvětví. */
  whole(node: number): { path: number[]; closed: boolean } | null {
    const [first, second] = [...at(this.links, node)];
    if (first === undefined) return null;
    const walk = (next: number): number[] | null => {
      const out = [node, next];
      while (at(out, out.length - 1) !== node) {
        const [prev, cur] = [at(out, out.length - 2), at(out, out.length - 1)];
        const ways = [...at(this.links, cur)].filter((x) => x !== prev);
        if (!ways.length) return out;
        if (ways.length > 1) return null;
        out.push(at(ways, 0));
      }
      return out;
    };
    const one = walk(first);
    if (!one) return null;
    if (at(one, one.length - 1) === node) return { path: one.slice(0, -1), closed: true };
    const two = second === undefined ? [node] : walk(second);
    return two && { path: [...two.reverse(), ...one.slice(1)], closed: false };
  }
}

export type EdgeLine =
  | SurfaceLine
  /** `none` = těleso hranu nemá, `far` = bod je od hrany daleko, `gap` = body hrana nespojuje, `fork` = větví se. */
  | { readonly error: 'none' | 'far' | 'gap' | 'fork'; readonly at: number; readonly d?: number };

/** Čára po vyznačených hranách přes zadané body; jediný bod = celá hrana, která jím prochází. */
export function edgeLine(m: TriMesh, via: readonly Vec3[], closed: boolean, reach: number): EdgeLine {
  const net = new EdgeNet(m);
  const nodes: number[] = [];
  for (const [i, p] of via.entries()) {
    const hit = net.insert(p);
    if (!hit) return { error: 'none', at: i };
    if (hit.d > reach) return { error: 'far', at: i, d: hit.d };
    nodes.push(hit.node);
  }
  const line = (path: readonly number[], ring: boolean) =>
    simplified({ points: path.map((k) => at(net.points, k)), closed: ring });
  if (nodes.length === 1) {
    const all = net.whole(at(nodes, 0));
    return all ? line(all.path, all.closed) : { error: 'fork', at: 0 };
  }
  const path: number[] = [];
  for (let i = 0; i < (closed ? nodes.length : nodes.length - 1); i++) {
    const own = net.route(at(nodes, i), at(nodes, (i + 1) % nodes.length));
    if (!own) return { error: 'gap', at: i };
    path.push(...own.slice(0, -1));
  }
  return line(closed ? path : [...path, at(nodes, nodes.length - 1)], closed);
}
