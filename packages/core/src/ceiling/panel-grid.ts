// Dělení plochy úrovně na kazety a lamely (návrh podhledů P9): počátek od středu, nebo od rohu, spáry, celé a řezané kazety
// a střed kazety pro svítidlo. Jediný výpočet pro kresbu, řez, 3D, IFC, výpis i přichycení.
import { clipRect, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { insidePolys, ringsOf } from './segments.ts';
import type { CeilingSolved } from './solve.ts';
import type { CeilingGridStart, CeilingPanel } from './types.ts';

/** Přímky, které plochu dělí v jednom směru, i s oběma kraji (mm v osách rastru). */
type Lines = readonly number[];

export interface PanelGrid {
  readonly panel: CeilingPanel;
  readonly start: CeilingGridStart;
  /** Natočení rastru podle nejdelší strany podhledu (jednotkový směr osy x). */
  readonly ex: Vec2;
  readonly polygons: readonly PlanePolygon[];
  readonly xs: Lines;
  readonly ys: Lines;
}

/** Zbytek pod touto mírou se nebere jako vlastní díl (mm, mm²). */
const [THIN, SPECK] = [1, 100] as const;
/** Kratší strany (úsečky oblouku) směr rastru neurčují (mm). */
const LONG = 300;

const local = (ex: Vec2, p: Vec2): Vec2 => ({ x: p.x * ex.x + p.y * ex.y, y: p.y * ex.x - p.x * ex.y });
const world = (ex: Vec2, p: Vec2): Vec2 => ({ x: p.x * ex.x - p.y * ex.y, y: p.x * ex.y + p.y * ex.x });
const turned = (polys: readonly PlanePolygon[], by: (p: Vec2) => Vec2): PlanePolygon[] =>
  polys.map((p) => ({ outer: p.outer.map(by), holes: p.holes.map((h) => h.map(by)) }));

/** Úsečka oblouku: k oběma sousedkám se láme jen mírně (krok oblouku je 3°). */
function onArc(r: readonly Vec2[], i: number): boolean {
  const at = (k: number) => r[(i + k + r.length) % r.length] as Vec2;
  const angle = (k: number) => Math.atan2(at(k + 1).y - at(k).y, at(k + 1).x - at(k).x);
  return [angle(0) - angle(-1), angle(1) - angle(0)].every((d) => {
    const turn = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    return turn > 1e-3 && turn < 0.2;
  });
}

/** Směr nejdelší strany, nejvýš o 45° od osy x: pravoúhlá místnost má rastr rovně, natočená podle stěn. */
function axisOf(plan: readonly PlanePolygon[]): Vec2 {
  let best = { len: LONG, angle: 0 };
  for (const r of ringsOf(plan))
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length] as Vec2;
      const len = dist(a, b);
      if (len > best.len + THIN && !onArc(r, i)) best = { len, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    });
  const quarter = Math.PI / 2;
  const angle = best.angle - Math.round(best.angle / quarter) * quarter;
  return Math.abs(angle) < 1e-4 ? { x: 1, y: 0 } : { x: Math.cos(angle), y: Math.sin(angle) };
}

/**
 * Spáry po `step` mezi kraji a–b. Od středu: vyšel-li by krajní díl užší než polovina, je ve středu díl místo spáry.
 * Od rohu: první díl je celý u kraje `from`, zbytek je na druhé straně.
 */
function linesOf(a: number, b: number, step: number, start: CeilingGridStart, from: number): Lines {
  const rest = ((b - a) / 2) % step;
  const middle = (a + b) / 2 + (rest > THIN && rest < step / 2 ? step / 2 : 0);
  const origin = start === 'corner' ? from : middle;
  const inner: number[] = [];
  for (let k = Math.ceil((a - origin) / step); origin + k * step < b - THIN; k++)
    if (origin + k * step > a + THIN) inner.push(origin + k * step);
  return [a, ...inner, b];
}

function made(s: CeilingSolved, levelId: Id): PanelGrid | null {
  const region = s.regions.find((r) => r.levelId === levelId);
  const panel = region?.type.panel;
  if (!region || !panel || panel.kind === 'perforated') return null;
  const own = s.levels.find((l) => l.id === levelId)?.level;
  const start = (own ?? s.ceiling).gridStart ?? 'center';
  const ex = axisOf(s.plan);
  const pts = ringsOf(region.polygons).flatMap((r) => r.map((p) => local(ex, p)));
  const [vx, vy] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...vx), Math.max(...vx), Math.min(...vy), Math.max(...vy)];
  const slat = panel.kind === 'slat';
  return {
    ...{ panel, start, ex, polygons: region.polygons },
    // Roh je vlevo nahoře, jak se půdorys čte.
    xs: slat ? [x0, x1] : linesOf(x0, x1, panel.width, start, x0),
    ys: linesOf(y0, y1, slat ? panel.width + panel.gap : panel.length, start, y1),
  };
}

const cache = new WeakMap<CeilingSolved, Map<Id, PanelGrid | null>>();

/** Rastr úrovně; null = úroveň nemá kazety ani lamely, nebo nemá plochu. */
export function panelGrid(s: CeilingSolved, levelId: Id): PanelGrid | null {
  const known = cache.get(s) ?? new Map<Id, PanelGrid | null>();
  cache.set(s, known);
  const hit = known.get(levelId);
  if (hit !== undefined) return hit;
  const grid = made(s, levelId);
  known.set(levelId, grid);
  return grid;
}

/** Úseky přímky `x = at` uvnitř obrysů; `flip` = přímky `y = at`. */
function cuts(rings: readonly (readonly Vec2[])[], at: number, flip: boolean): [Vec2, Vec2][] {
  const swap = (p: Vec2): Vec2 => (flip ? { x: p.y, y: p.x } : p);
  const hits = rings.flatMap((r) =>
    r.flatMap((a, i) => {
      const [p, q] = [swap(a), swap(r[(i + 1) % r.length] as Vec2)];
      return p.x <= at === q.x <= at ? [] : [p.y + ((at - p.x) / (q.x - p.x)) * (q.y - p.y)];
    }),
  );
  hits.sort((a, b) => a - b);
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i + 1 < hits.length; i += 2)
    out.push([swap({ x: at, y: hits[i] as number }), swap({ x: at, y: hits[i + 1] as number })]);
  return out;
}

/** Spáry kazet nebo lamel v ploše úrovně. */
export function gridJoints(g: PanelGrid): [Vec2, Vec2][] {
  const rings = ringsOf(turned(g.polygons, (p) => local(g.ex, p)));
  const along = (lines: Lines, flip: boolean) => lines.slice(1, -1).flatMap((at) => cuts(rings, at, flip));
  return [...along(g.xs, false), ...along(g.ys, true)].map(([a, b]) => [world(g.ex, a), world(g.ex, b)]);
}

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
const boxRing = ([x0, y0, x1, y1]: Box): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Zasahuje úsečka dovnitř obdélníku (dotyk strany se nepočítá)? */
function enters([x0, y0, x1, y1]: Box, a: Vec2, b: Vec2): boolean {
  let [t0, t1] = [0, 1];
  const d = { x: b.x - a.x, y: b.y - a.y };
  for (const [p, q] of [
    [-d.x, a.x - x0 - THIN / 2],
    [d.x, x1 - THIN / 2 - a.x],
    [-d.y, a.y - y0 - THIN / 2],
    [d.y, y1 - THIN / 2 - a.y],
  ] as const) {
    if (Math.abs(p) < 1e-9) {
      if (q <= 0) return false;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 < t1;
}

const steps = (lines: Lines): [number, number][] =>
  lines.slice(1).map((b, i) => [lines[i] as number, b] as [number, number]);

export interface TileCounts {
  readonly start: CeilingGridStart;
  readonly columns: number;
  readonly rows: number;
  readonly whole: number;
  readonly cut: number;
  /** Šířka krajních sloupců zleva a zprava a výška krajních řad shora a zdola (mm). */
  readonly sides: readonly [number, number];
  readonly ends: readonly [number, number];
}

/** Celé a řezané kazety úrovně; výřez pro svítidlo kazetu řezanou nedělá. Lamely se nepočítají. */
export function panelCounts(g: PanelGrid): TileCounts | null {
  const { panel } = g;
  if (panel.kind !== 'tile') return null;
  const polys = turned(g.polygons, (p) => local(g.ex, p));
  const edges = ringsOf(polys).flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length] as Vec2] as const));
  const [cols, rows] = [steps(g.xs), steps(g.ys)];
  let [whole, cut] = [0, 0];
  for (const [x0, x1] of cols)
    for (const [y0, y1] of rows) {
      const box: Box = [x0, y0, x1, y1];
      const crossed = edges.some(([a, b]) => enters(box, a, b));
      const middle = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
      if (!crossed && !insidePolys(middle, polys)) continue;
      const area = crossed ? polygonsArea(clipRect(polys, boxRing(box))) : (x1 - x0) * (y1 - y0);
      if (area <= SPECK) continue;
      if (area >= panel.width * panel.length - THIN * (panel.width + panel.length)) whole++;
      else cut++;
    }
  const size = (l: readonly (readonly [number, number])[], i: number) => {
    const [a = 0, b = 0] = l.at(i) ?? [];
    return b - a;
  };
  return {
    ...{ start: g.start, columns: cols.length, rows: rows.length, whole, cut },
    sides: [size(cols, 0), size(cols, -1)],
    ends: [size(rows, -1), size(rows, 0)],
  };
}

/**
 * Střed dílu pod `v`. Delší kus kryje celé díly (přes sudý počet sedne na spáru), a to nejbližší, kde se vejde mezi kraje
 * plochy `free`; když se nevejde nikam, zůstane, kde je.
 */
function snapAxis(
  lines: Lines,
  v: number,
  step: number,
  size: number,
  free: readonly [number, number],
): number {
  const middles = steps(lines).map(([a, b]) => (a + b) / 2);
  if (size <= step) return middles[steps(lines).findIndex(([, q]) => v <= q)] ?? v;
  const even = Math.round(size / step - 0.01) % 2 === 0;
  const fit = (even ? lines.slice(1, -1) : middles).filter(
    (q) => q - size / 2 >= free[0] - THIN && q + size / 2 <= free[1] + THIN,
  );
  return fit.length ? fit.reduce((best, q) => (Math.abs(q - v) < Math.abs(best - v) ? q : best)) : v;
}

/** Od kraje ke kraji plochy bodem `p` ve směru osy. */
function spanAt(rings: readonly (readonly Vec2[])[], p: Vec2, axis: 'x' | 'y'): readonly [number, number] {
  const flip = axis === 'x';
  const own = cuts(rings, flip ? p.y : p.x, flip).map(([a, b]) => [a[axis], b[axis]] as const);
  return own.find(([a, b]) => a <= p[axis] && p[axis] <= b) ?? [-Infinity, Infinity];
}

/** Bod, do kterého zařízení v rastru kazet sedne; `size` = jeho délka a šířka, `along` = směr délky. */
export function tileSpot(g: PanelGrid, at: Vec2, size: readonly [number, number], along: Vec2): Vec2 | null {
  const { panel, ex } = g;
  if (panel.kind !== 'tile' || !insidePolys(at, g.polygons)) return null;
  const p = local(ex, at);
  const [w, d] = Math.abs(along.x * ex.x + along.y * ex.y) > 0.7 ? size : [size[1], size[0]];
  const polys = turned(g.polygons, (v) => local(ex, v));
  const x = snapAxis(g.xs, p.x, panel.width, w, spanAt(ringsOf(polys), p, 'x'));
  const spot = { x, y: snapAxis(g.ys, p.y, panel.length, d, spanAt(ringsOf(polys), p, 'y')) };
  const q = world(ex, spot);
  if (insidePolys(q, g.polygons)) return q;
  // Kazeta říznutá šikmou nebo oblou stranou: střed toho, co z ní zbylo.
  const cell = (lines: Lines, v: number) => steps(lines).find(([, e]) => v <= e) ?? [v, v];
  const [[x0, x1], [y0, y1]] = [cell(g.xs, p.x), cell(g.ys, p.y)];
  const left = clipRect(polys, boxRing([x0, y0, x1, y1]));
  const pts = left.flatMap((l) => l.outer);
  const mid = (k: 'x' | 'y') => (Math.min(...pts.map((v) => v[k])) + Math.max(...pts.map((v) => v[k]))) / 2;
  const rest = world(ex, { x: mid('x'), y: mid('y') });
  return insidePolys(rest, g.polygons) ? rest : at;
}

/** Přesah pruhů přes kraj plochy (mm): deska sahá i nad kaslík, kam rastr nevidí. */
const OVER = 1000;
const strips = (g: PanelGrid, boxes: readonly Box[], area: readonly PlanePolygon[]): PlanePolygon[] =>
  intersectPolys(
    area,
    boxes.map((b) => ({ outer: boxRing(b).map((p) => world(g.ex, p)), holes: [] })),
  );

/** Lamely: plocha desky bez mezer; mezera je na spáře, od kraje začíná lamela. */
export function slats(g: PanelGrid, area: readonly PlanePolygon[]): PlanePolygon[] {
  if (g.panel.kind !== 'slat' || !g.panel.gap) return [...area];
  const half = g.panel.gap / 2;
  const [x0 = 0, x1 = 0] = g.xs;
  const all = steps(g.ys);
  const boxes = all.flatMap(([a, b], i): Box[] => {
    const lo = i ? a + half : a - OVER;
    const hi = i < all.length - 1 ? b - half : b + OVER;
    return hi - lo > THIN ? [[x0 - OVER, lo, x1 + OVER, hi]] : [];
  });
  return strips(g, boxes, area);
}

/** Viditelné pásnice T roštu šířky `width` pod kazetami. */
export function teeStrips(g: PanelGrid, width: number, area: readonly PlanePolygon[]): PlanePolygon[] {
  if (g.panel.kind !== 'tile') return [];
  const [x0, x1] = [g.xs[0] as number, g.xs.at(-1) as number];
  const [y0, y1] = [g.ys[0] as number, g.ys.at(-1) as number];
  const h = width / 2;
  const down = g.xs.slice(1, -1).map((x): Box => [x - h, y0, x + h, y1]);
  const across = g.ys.slice(1, -1).map((y): Box => [x0, y - h, x1, y + h]);
  return strips(g, [...down, ...across], area);
}
