// Která čára je pod kurzorem a co z ní zmizí (rozhodl Code 3, 6, 8). Celá čára = souvislý úsek prvku na jedné přímce
// nebo oblouku; do záznamu patří všechny prvky, které v něm kreslí totéž, jinak by čára zůstala vidět.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { shared, type Seg } from '../section/hidden-once.ts';
import { curveAround } from './curve.ts';
import { CRUMB, mergeSpans, pointAt, SAME, segLength, type Edge, type Span } from './edges.ts';
import type { HiddenLinePart } from './types.ts';

/** Kolik čáry se bere: celá, jen mezi nejbližšími průsečíky, nebo od `at` do bodu `to`. */
export const LINE_EXTENTS = ['line', 'crossings', 'points'] as const;
export type LineExtent = (typeof LINE_EXTENTS)[number];

export interface LinePick {
  /** Úsek ve výkresu (lomená čára, u rovné dva body). */
  readonly points: readonly Vec2[];
  readonly length: number;
  readonly parts: readonly HiddenLinePart[];
}

export interface PickOptions {
  readonly extent?: LineExtent;
  readonly to?: Vec2;
  /** Dosah od bodu k čáře (mm modelu). */
  readonly tolerance: number;
}

/** Poloha paty kolmice z bodu na úsečku (mm od začátku) a vzdálenost. */
function foot(q: Vec2, [a, b]: Seg): { t: number; d: number } {
  const len = segLength([a, b]);
  const raw = ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (len || 1);
  const t = Math.min(len, Math.max(0, raw));
  const p = pointAt([a, b], t);
  return { t, d: Math.hypot(q.x - p.x, q.y - p.y) };
}

/** Hrany v dosahu bodu od nejbližší. */
function reached(edges: readonly Edge[], q: Vec2, tolerance: number): Edge[] {
  return edges
    .map((e) => ({ e, d: foot(q, e.seg).d }))
    .filter((x) => x.d <= tolerance)
    .sort((x, y) => x.d - y.d)
    .map((x) => x.e);
}

/** Úsečka prodloužená oběma směry – hledá se, co na její přímce leží. */
const FAR = 1e6;
function stretched([a, b]: Seg): Seg {
  const len = segLength([a, b]);
  const [dx, dy] = [((b.x - a.x) / len) * FAR, ((b.y - a.y) / len) * FAR];
  return [
    { x: a.x - dx, y: a.y - dy },
    { x: b.x + dx, y: b.y + dy },
  ];
}

/** Rozsahy hran na úsečce po prvcích. */
function spansOn(seg: Seg, edges: readonly Edge[]): Map<Id, { spans: Span[]; role: string }> {
  const out = new Map<Id, { spans: Span[]; role: string }>();
  for (const e of edges) {
    const s = shared(seg, e.seg);
    if (!s) continue;
    const own = out.get(e.elementId) ?? { spans: [], role: e.role };
    own.spans.push(s);
    out.set(e.elementId, own);
  }
  return out;
}

/** Celá rovná čára: souvislý úsek každého prvku, který kreslí v místě kliknutí. */
function straight(edge: Edge, edges: readonly Edge[], at: Vec2): Seg {
  const line = stretched(edge.seg);
  const t = foot(at, edge.seg).t + FAR;
  const hits = [...spansOn(line, edges).values()].flatMap(({ spans }) =>
    mergeSpans(spans).filter(([from, to]) => t >= from - SAME && t <= to + SAME),
  );
  const [from, to] = [Math.min(...hits.map((h) => h[0])), Math.max(...hits.map((h) => h[1]))];
  return [pointAt(line, from), pointAt(line, to)];
}

const totals = (path: readonly Seg[]): number[] =>
  path.reduce<number[]>((l, s) => [...l, (l.at(-1) as number) + segLength(s)], [0]);

/** Poloha bodu po lomené čáře (mm od začátku). */
function along(path: readonly Seg[], q: Vec2): number {
  const at = totals(path);
  let best = { d: Infinity, t: 0 };
  path.forEach((s, i) => {
    const f = foot(q, s);
    if (f.d < best.d) best = { d: f.d, t: (at[i] as number) + f.t };
  });
  return best.t;
}

function clipped(path: readonly Seg[], from: number, to: number): Seg[] {
  const at = totals(path);
  return path.flatMap((s, i): Seg[] => {
    const start = at[i] as number;
    const [a, b] = [Math.max(0, from - start), Math.min(segLength(s), to - start)];
    return b - a > 1e-6 ? [[pointAt(s, a), pointAt(s, b)]] : [];
  });
}

/** Kde úsečku protíná jiná hrana nebo se jí dotýká koncem (mm od začátku); rovnoběžná = nikde. */
function crossing(s: Seg, e: Seg): number | null {
  const [ls, le] = [segLength(s), segLength(e)];
  const [ux, uy] = [(s[1].x - s[0].x) / ls, (s[1].y - s[0].y) / ls];
  const [vx, vy] = [(e[1].x - e[0].x) / le, (e[1].y - e[0].y) / le];
  const den = ux * vy - uy * vx;
  if (Math.abs(den) < 0.01) return null;
  const [wx, wy] = [e[0].x - s[0].x, e[0].y - s[0].y];
  const t = (wx * vy - wy * vx) / den;
  const k = (wx * uy - wy * ux) / den;
  return t >= -SAME && t <= ls + SAME && k >= -SAME && k <= le + SAME ? t : null;
}

/** Místa čáry, kde ji protíná nebo se jí dotýká jiná hrana (mm od začátku). */
function crossings(path: readonly Seg[], edges: readonly Edge[]): number[] {
  const at = totals(path);
  const others = edges.filter((e) => !path.some((s) => shared(s, e.seg)));
  return path.flatMap((s, i) =>
    others.flatMap((e) => {
      const t = crossing(s, e.seg);
      return t === null ? [] : [(at[i] as number) + t];
    }),
  );
}

/** Úsek mezi nejbližšími dvěma průsečíky kolem místa kliknutí. */
function between(path: readonly Seg[], edges: readonly Edge[], q: number): [number, number] {
  const stops = crossings(path, edges);
  const end = totals(path).at(-1) as number;
  return [Math.max(0, ...stops.filter((x) => x <= q)), Math.min(end, ...stops.filter((x) => x > q))];
}

/** Díly záznamu: co který prvek v úseku kreslí. */
function partsAlong(path: readonly Seg[], edges: readonly Edge[]): HiddenLinePart[] {
  const out = new Map<Id, { role: string; runs: Vec2[][] }>();
  for (const seg of path)
    for (const [id, { spans, role }] of spansOn(seg, edges)) {
      const own = out.get(id) ?? { role, runs: [] };
      for (const [a, b] of mergeSpans(spans)) {
        const [p, q] = [pointAt(seg, a), pointAt(seg, b)];
        const last = own.runs.at(-1);
        const end = last?.at(-1);
        if (last && end && Math.hypot(end.x - p.x, end.y - p.y) <= SAME) last.push(q);
        else own.runs.push([p, q]);
      }
      out.set(id, own);
    }
  return [...out].flatMap(([elementId, { role, runs }]) =>
    runs
      .filter((r) => pathLength(r) > CRUMB || path.length > 1)
      .map((points) => ({ elementId, role, points })),
  );
}

export const pathLength = (points: readonly Vec2[]): number =>
  points.slice(1).reduce((n, b, i) => n + segLength([points[i] as Vec2, b]), 0);

/** Hrany v obálce čáry – dál od ní nic neprotíná ani nekreslí totéž (oblouk má desítky úseček). */
function aroundPath(path: readonly Seg[], edges: readonly Edge[]): readonly Edge[] {
  const all = path.flat();
  const [xs, ys] = [all.map((q) => q.x), all.map((q) => q.y)];
  const [x0, x1] = [Math.min(...xs) - CRUMB, Math.max(...xs) + CRUMB];
  const [y0, y1] = [Math.min(...ys) - CRUMB, Math.max(...ys) + CRUMB];
  return edges.filter(
    ({ seg: [a, b] }) =>
      Math.max(a.x, b.x) >= x0 &&
      Math.min(a.x, b.x) <= x1 &&
      Math.max(a.y, b.y) >= y0 &&
      Math.min(a.y, b.y) <= y1,
  );
}

/** Celá čára, na které hrana leží. */
function wholeLine(edge: Edge, edges: readonly Edge[], at: Vec2): readonly Seg[] {
  const own = edges.filter((e) => e.elementId === edge.elementId).map((e) => e.seg);
  const curve = curveAround(edge.seg, own);
  return curve.length > 1 ? curve : [straight(edge, edges, at)];
}

/** Kolik hran v místě kliknutí se zkouší, než se vybere ta, na které leží i druhý bod. */
const MANY = 12;

/** Celá čára v místě `at`; se dvěma body ta, na které leží oba (první bod bývá průsečík dvou čar). */
function lineUnder(edges: readonly Edge[], at: Vec2, o: PickOptions): readonly Seg[] | null {
  const near = reached(edges, at, o.tolerance);
  const [first] = near;
  if (!first) return null;
  const { to } = o;
  if (o.extent !== 'points' || !to) return wholeLine(first, edges, at);
  const away = (path: readonly Seg[]) => Math.min(...path.map((s) => foot(to, s).d));
  const paths = near.slice(0, MANY).map((e) => wholeLine(e, edges, at));
  return paths.reduce((best, p) => (away(p) < away(best) - SAME ? p : best));
}

/** Konce celé čáry a její průsečíky s jinými – body, ke kterým se přichytí výběr úseku. */
export function lineStops(edges: readonly Edge[], at: Vec2, o: PickOptions): Vec2[] {
  const path = lineUnder(edges, at, o);
  if (!path) return [];
  const starts = totals(path);
  const end = starts.at(-1) as number;
  const point = (t: number): Vec2 => {
    const i = Math.max(
      0,
      starts.findIndex((x, k) => t <= (starts[k + 1] ?? Infinity) && t >= x - SAME),
    );
    const seg = path[Math.min(i, path.length - 1)] as Seg;
    return pointAt(seg, t - (starts[i] as number));
  };
  return [0, ...crossings(path, edges).filter((t) => t > SAME && t < end - SAME), end].map(point);
}

/** Čára nejblíž bodu `at`; null = v dosahu žádná hrana prvku není. */
export function pickLine(edges: readonly Edge[], at: Vec2, o: PickOptions): LinePick | null {
  let path = lineUnder(edges, at, o);
  if (!path) return null;
  const q = along(path, at);
  const near = aroundPath(path, edges);
  if (o.extent === 'crossings') path = clipped(path, ...between(path, near, q));
  if (o.extent === 'points' && o.to) {
    const t = along(path, o.to);
    path = clipped(path, Math.min(q, t), Math.max(q, t));
  }
  const first = path[0];
  if (!first) return null;
  const points = [first[0], ...path.map((s) => s[1])];
  const parts = partsAlong(path, near);
  return parts.length ? { points, length: pathLength(points), parts } : null;
}
