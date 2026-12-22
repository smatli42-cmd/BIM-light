// Spojení čar konec na konec v lomené čáry: rohy jsou ostré a přímka rozdělená na úseky je jedna. Osamocený útržek
// se zahodí.
import type { Vec2 } from '../geometry/index.ts';
import type { LineClass, VisibleLine } from './types.ts';

/** Konce blíž než tolik (mm papíru) jsou jeden bod. */
const JOIN = 0.02;
/** Kratší osamocená čára (mm papíru) je útržek. */
const SCRAP = 0.3;
/** Bod na přímce mezi sousedy do této odchylky (mm papíru) se vynechá. */
const STRAIGHT = 0.002;

export interface Chain {
  readonly body: number;
  readonly cls: LineClass;
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

/** Čísla bodů; body v toleranci mají stejné číslo. */
class Points {
  readonly at: Vec2[] = [];
  private readonly cells = new Map<string, number[]>();
  constructor(private readonly tol: number) {}

  id(x: number, y: number): number {
    const [i, j] = [Math.round(x / this.tol), Math.round(y / this.tol)];
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const n of this.cells.get(`${a},${b}`) ?? []) {
          const p = this.at[n] as Vec2;
          if (Math.hypot(p.x - x, p.y - y) <= this.tol) return n;
        }
    const key = `${i},${j}`;
    this.cells.set(key, [...(this.cells.get(key) ?? []), this.at.length]);
    return this.at.push({ x, y }) - 1;
  }
}

interface Link {
  readonly a: number;
  readonly b: number;
  readonly style: string;
  readonly v: VisibleLine;
}

/** V každém bodě spojí dvojice čar téhož vzhledu: jediné dvě, jinak ty, které na sebe navazují přímo. */
function pairUp(links: readonly Link[], pts: Points): Map<string, number> {
  const ends = new Map<number, number[]>();
  links.forEach((l, i) => {
    for (const n of [l.a, l.b]) ends.set(n, [...(ends.get(n) ?? []), i]);
  });
  const next = new Map<string, number>();
  for (const [node, list] of ends) {
    const dir = (i: number): Vec2 => {
      const l = links[i] as Link;
      const [p, q] = [pts.at[node] as Vec2, pts.at[l.a === node ? l.b : l.a] as Vec2];
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
    };
    const pairs: { i: number; j: number; bend: number }[] = [];
    list.forEach((i, k) => {
      for (const j of list.slice(k + 1)) {
        if ((links[i] as Link).style !== (links[j] as Link).style) continue;
        const [d, e] = [dir(i), dir(j)];
        pairs.push({ i, j, bend: 1 + d.x * e.x + d.y * e.y });
      }
    });
    pairs.sort((x, y) => x.bend - y.bend);
    const used = new Set<number>();
    for (const { i, j } of pairs) {
      if (used.has(i) || used.has(j)) continue;
      used.add(i).add(j);
      next.set(`${node}|${i}`, j);
      next.set(`${node}|${j}`, i);
    }
  }
  return next;
}

/** Vynechá body na přímce. */
function straighten(pts: readonly Vec2[], closed: boolean, tol: number): Vec2[] {
  const out: Vec2[] = [];
  const n = pts.length;
  pts.forEach((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return void out.push(p);
    const [a, b] = [out[out.length - 1] ?? (pts[(i + n - 1) % n] as Vec2), pts[(i + 1) % n] as Vec2];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(dx, dy);
    const off = l ? Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / l : Infinity;
    const forward = (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) > 0;
    if (off > tol || !forward) out.push(p);
  });
  return out;
}

const length = (p: readonly Vec2[]) =>
  p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - (p[i - 1] as Vec2).x, q.y - (p[i - 1] as Vec2).y) : 0), 0);

/** Lomené čáry; `styleOf` = čáry s různým vzhledem se nespojí. */
export function chainLines(
  lines: readonly VisibleLine[],
  unit: number,
  styleOf: (v: VisibleLine) => string,
): Chain[] {
  const pts = new Points(JOIN * unit);
  const links = lines
    .map((v): Link => ({ a: pts.id(v.ax, v.ay), b: pts.id(v.bx, v.by), style: `${v.cls}|${styleOf(v)}`, v }))
    .filter((l) => l.a !== l.b);
  const degree = new Map<number, number>();
  for (const l of links) for (const n of [l.a, l.b]) degree.set(n, (degree.get(n) ?? 0) + 1);
  const next = pairUp(links, pts);
  const used = new Set<number>();
  const walk = (i: number, from: number): number[] => {
    const nodes: number[] = [];
    for (let [k, node]: [number | undefined, number] = [i, from]; k !== undefined;) {
      used.add(k);
      const l: Link = links[k] as Link;
      node = l.a === node ? l.b : l.a;
      nodes.push(node);
      const n = next.get(`${node}|${k}`);
      k = n === undefined || used.has(n) ? undefined : n;
    }
    return nodes;
  };
  const out: Chain[] = [];
  links.forEach((l, i) => {
    if (used.has(i)) return;
    const right = walk(i, l.a);
    const back = next.get(`${l.a}|${i}`);
    const left = back === undefined || used.has(back) ? [] : walk(back, l.a);
    const nodes = [...left.reverse(), l.a, ...right];
    const [first, last] = [nodes[0] as number, nodes[nodes.length - 1] as number];
    const closed = first === last && nodes.length > 3;
    const raw = nodes.map((n) => pts.at[n] as Vec2);
    if (length(raw) < SCRAP * unit && degree.get(first) === 1 && degree.get(last) === 1) return;
    const points = straighten(closed ? raw.slice(0, -1) : raw, closed, STRAIGHT * unit);
    if (points.length > 1) out.push({ body: l.v.body, cls: l.v.cls, points, closed });
  });
  return out;
}
