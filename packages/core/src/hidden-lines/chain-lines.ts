// Spojení čar konec na konec v lomené čáry: rohy jsou ostré a přímka rozdělená na úseky je jedna. Osamocený útržek
// se zahodí.
import type { Vec2 } from '../geometry/index.ts';
import { simplify, simplifyRing } from './simplify.ts';
import type { LineClass, VisibleLine } from './types.ts';

/** Konce blíž než tolik (mm papíru) jsou jeden bod. */
const JOIN = 0.02;
/** Kratší osamocená čára (mm papíru) je útržek. */
const SCRAP = 0.3;
/** Bod, bez kterého se čára nezmění o víc (mm papíru), se vynechá. */
const STRAIGHT = 0.002;
/** Čára přesáhne roh, za kterým pokračuje jiný prvek, o tolik (mm papíru): roh zůstane ostrý. */
const STUB = 0.5;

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
    let [best, found] = [this.tol, -1];
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const n of this.cells.get(`${a},${b}`) ?? []) {
          const p = this.at[n] as Vec2;
          const d = Math.hypot(p.x - x, p.y - y);
          if (d <= best) [best, found] = [d, n];
        }
    if (found >= 0) return found;
    const key = `${i},${j}`;
    this.cells.set(key, [...(this.cells.get(key) ?? []), this.at.length]);
    return this.at.push({ x, y }) - 1;
  }
}

/** Číslo bodu pro oba konce čar: týž bod dostane vždy totéž číslo, i když mezitím vznikl bližší. */
function numbering(pts: Points, tol: number): (x: number, y: number) => number {
  const exact = new Points(tol / 100);
  const given: number[] = [];
  return (x, y) => {
    const n = exact.id(x, y);
    return (given[n] ??= pts.id(x, y));
  };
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

const length = (p: readonly Vec2[]) =>
  p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - (p[i - 1] as Vec2).x, q.y - (p[i - 1] as Vec2).y) : 0), 0);

interface Path {
  readonly nodes: readonly number[];
  /** Čára mezi `nodes[i]` a `nodes[i + 1]`. */
  readonly links: readonly VisibleLine[];
}

/** Rozdělí čáru tam, kde pokračuje jiným prvkem; každý kus přesáhne o kousek za společný roh. */
function byOwner(p: Path, pts: Points, stub: number, ownerOf: (v: VisibleLine) => string) {
  const owners = p.links.map(ownerOf);
  const n = p.links.length;
  const closed = p.nodes[0] === p.nodes[n];
  const at = (i: number) => pts.at[p.nodes[i > n ? i - n : i] as number] as Vec2;
  const start = closed ? owners.findIndex((o, i) => o !== owners[(i + n - 1) % n]) : 0;
  if (start < 0 || owners.every((o) => o === owners[0]))
    return [{ v: p.links[0] as VisibleLine, points: p.nodes.map((_, i) => at(i)) }];
  const out: { v: VisibleLine; points: Vec2[] }[] = [];
  for (let k = 0; k < n;) {
    const from = start + k;
    const owner = owners[from % n];
    const points = [at(from)];
    for (; k < n && owners[(start + k) % n] === owner; k++) points.push(at(start + k + 1));
    if (k < n || closed) {
      const [a, b] = [at(start + k), at(((start + k) % n) + 1)];
      const t = Math.min(1, stub / (Math.hypot(b.x - a.x, b.y - a.y) || 1));
      points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    out.push({ v: p.links[from % n] as VisibleLine, points });
  }
  return out;
}

/** Lomené čáry; `styleOf` = čáry s různým vzhledem se nespojí. */
export function chainLines(
  lines: readonly VisibleLine[],
  unit: number,
  styleOf: (v: VisibleLine) => string,
  ownerOf: (v: VisibleLine) => string,
): Chain[] {
  const pts = new Points(JOIN * unit);
  const id = numbering(pts, JOIN * unit);
  const links = lines
    .map((v): Link => ({ a: id(v.ax, v.ay), b: id(v.bx, v.by), style: `${v.cls}|${styleOf(v)}`, v }))
    .filter((l) => l.a !== l.b);
  const degree = new Map<number, number>();
  for (const l of links) for (const n of [l.a, l.b]) degree.set(n, (degree.get(n) ?? 0) + 1);
  const next = pairUp(links, pts);
  const used = new Set<number>();
  const walk = (i: number, from: number) => {
    const nodes: number[] = [];
    const lines: VisibleLine[] = [];
    for (let [k, node]: [number | undefined, number] = [i, from]; k !== undefined;) {
      used.add(k);
      const l: Link = links[k] as Link;
      node = l.a === node ? l.b : l.a;
      nodes.push(node);
      lines.push(l.v);
      const n = next.get(`${node}|${k}`);
      k = n === undefined || used.has(n) ? undefined : n;
    }
    return { nodes, lines };
  };
  const out: Chain[] = [];
  links.forEach((l, i) => {
    if (used.has(i)) return;
    const right = walk(i, l.a);
    const back = next.get(`${l.a}|${i}`);
    const left = back === undefined || used.has(back) ? { nodes: [], lines: [] } : walk(back, l.a);
    const nodes = [...left.nodes.reverse(), l.a, ...right.nodes];
    const [first, last] = [nodes[0] as number, nodes[nodes.length - 1] as number];
    const closed = first === last && nodes.length > 3;
    const raw = nodes.map((n) => pts.at[n] as Vec2);
    if (length(raw) < SCRAP * unit && degree.get(first) === 1 && degree.get(last) === 1) return;
    const links = [...left.lines.reverse(), ...right.lines];
    const parts = byOwner({ nodes, links }, pts, STUB * unit, ownerOf);
    for (const { v, points } of parts) {
      const ring = closed && parts.length === 1;
      const p = ring ? simplifyRing(points.slice(0, -1), STRAIGHT * unit) : simplify(points, STRAIGHT * unit);
      if (p.length > 1) out.push({ body: v.body, cls: v.cls, points: p, closed: ring });
    }
  });
  return out;
}
