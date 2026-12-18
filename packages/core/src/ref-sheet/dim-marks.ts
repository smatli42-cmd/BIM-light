// Kótovací čára a její značky (navrh-pdf-podklad 4.4, PM2): měří se vzdálenost značek (vynášecí čára,
// šikmá čárka, šipka, tečka), ne délka kótovací čáry – ta za značky přesahuje.
import { cross, dot, sub, type Vec2 } from '../geometry/vec.ts';
import { itemBox, rectCenter } from './bbox.ts';
import type { RefItem } from './types.ts';

/** Úsečka listu (samostatná nebo úsek lomené čáry) a její položka. */
export interface RefSeg {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly item: RefItem;
}

/** Rovnoběžnost do 3°; značky do 0,3 mm; značka nejvýš 2,5 × výška textu. */
const PARALLEL = Math.sin((3 * Math.PI) / 180);
const MARK_TOL = 0.3;
const MARK_SIZE = 2.5;

/** Přímé úseky čar listu (oblouky lomených čar se vynechají). */
export function segmentsOf(items: readonly RefItem[]): RefSeg[] {
  const out: RefSeg[] = [];
  for (const it of items) {
    if (it.kind === 'line') out.push({ a: it.a, b: it.b, item: it });
    if (it.kind !== 'polyline') continue;
    const n = it.points.length;
    for (let i = 0; i < (it.closed ? n : n - 1); i++)
      if (Math.abs(it.bulges[i] ?? 0) < 1e-6)
        out.push({ a: it.points[i] as Vec2, b: it.points[(i + 1) % n] as Vec2, item: it });
  }
  return out;
}

/** Přímka kóty: počátek, jednotkový směr, délka. */
export interface DimAxis {
  readonly o: Vec2;
  readonly u: Vec2;
  readonly len: number;
  readonly seg: RefSeg;
}

export function axisOf(seg: RefSeg): DimAxis {
  const d = sub(seg.b, seg.a);
  const len = Math.hypot(d.x, d.y);
  return { o: seg.a, u: { x: d.x / len, y: d.y / len }, len, seg };
}

type Text = Extract<RefItem, { kind: 'text' }>;

/**
 * Kótovací čára textu: rovnoběžná, blízko (do 1,5 h); přednost má stejná hladina a čára pod textem (text kóty
 * stojí nad svou čárou, ve směru čtení).
 */
export function dimLineOf(t: Text, segs: readonly RefSeg[]): DimAxis | null {
  const c = rectCenter(itemBox(t));
  const dir = { x: Math.cos((t.angle * Math.PI) / 180), y: Math.sin((t.angle * Math.PI) / 180) };
  let best: DimAxis | null = null;
  let bestScore = Infinity;
  for (const s of segs) {
    if (s.item.id === t.id) continue;
    const ax = axisOf(s);
    if (ax.len < 1 || Math.abs(cross(ax.u, dir)) > PARALLEL) continue;
    const off = Math.abs(cross(ax.u, sub(c, ax.o)));
    const along = dot(sub(c, ax.o), ax.u);
    if (off > 1.5 * t.height || along < -t.height || along > ax.len + t.height) continue;
    const side = cross(dir, sub(c, ax.o)) >= -0.3 * t.height;
    const score = off + (s.item.layer === t.layer ? 0 : 1000) + (side ? 0 : 100);
    if (score < bestScore) [best, bestScore] = [ax, score];
  }
  return best;
}

type Mark = { t: number; tick: boolean; seg?: RefSeg };

/** Čárka: samostatná úsečka 0,4–2,5 h, šikmá 30–60° nebo kolmá (80–90°) ke kótovací čáře. */
function isTick(ax: DimAxis, s: RefSeg, l: number, h: number): boolean {
  if (s.item.kind !== 'line' || l < 0.4 * h || l > MARK_SIZE * h) return false;
  const cos = Math.abs(dot(ax.u, sub(s.b, s.a))) / l;
  return (cos >= 0.5 && cos <= 0.87) || cos <= 0.17;
}

/**
 * Značka z úseku: čárka se středem na přímce (kousky obrysů a šikmé značky výšek čárkou nejsou), nebo
 * vynášecí čára ve stejné hladině, která na přímce končí (přesah do 1,5 h) – vynášecí čáry jiných kót
 * přímkou procházejí, ty značkou nejsou.
 */
function segMark(ax: DimAxis, s: RefSeg, h: number): Mark | null {
  const d = sub(s.b, s.a);
  const l2 = Math.hypot(d.x, d.y);
  const den = cross(ax.u, d);
  if (l2 < 1e-6 || Math.abs(den) / l2 < PARALLEL) return null;
  const w = sub(s.a, ax.o);
  const t = cross(w, d) / den;
  const k = cross(w, ax.u) / den;
  if (k < -MARK_TOL / l2 || k > 1 + MARK_TOL / l2 || t < -MARK_TOL || t > ax.len + MARK_TOL) return null;
  const m = { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
  if (isTick(ax, s, l2, h) && Math.abs(cross(ax.u, sub(m, ax.o))) <= MARK_TOL * 2)
    return { t, tick: true, seg: s };
  const endGap = Math.min(Math.abs(k), Math.abs(1 - k)) * l2;
  return s.item.layer === ax.seg.item.layer && endGap <= 1.5 * h ? { t, tick: false } : null;
}

/** Poloha šipky (vrchol na přímce) nebo tečky (střed na přímce). */
function symbolMark(ax: DimAxis, it: RefItem, h: number): number | null {
  const off = (p: Vec2) => Math.abs(cross(ax.u, sub(p, ax.o)));
  const at = (p: Vec2) => dot(sub(p, ax.o), ax.u);
  const b = itemBox(it);
  if (Math.max(b.x1 - b.x0, b.y1 - b.y0) > MARK_SIZE * h) return null;
  if (it.kind === 'circle') return off(it.c) <= MARK_TOL ? at(it.c) : null;
  if (it.kind !== 'fill') return null;
  const tips = it.points.filter((p) => off(p) <= MARK_TOL);
  if (tips.length === 1) return at(tips[0] as Vec2);
  const c = rectCenter(b);
  return tips.length === 0 && off(c) <= MARK_TOL ? at(c) : null;
}

/** Čárka se nedotýká jiné čáry (hrana trojúhelníku výškové kóty nebo šipky čárkou není). */
function alone(tick: RefSeg, segs: readonly RefSeg[]): boolean {
  const near = (p: Vec2, q: Vec2) => Math.abs(p.x - q.x) < 0.1 && Math.abs(p.y - q.y) < 0.1;
  return !segs.some((s) => s !== tick && [s.a, s.b].some((p) => near(p, tick.a) || near(p, tick.b)));
}

/** Značky na kótovací čáře, seřazené a sloučené do 0,3 mm; čárky a šipky mají přednost před vynášecími. */
export function marksOn(
  ax: DimAxis,
  segs: readonly RefSeg[],
  symbols: readonly RefItem[],
  h: number,
): number[] {
  const marks: Mark[] = [];
  for (const s of segs) {
    if (s === ax.seg || s.item === ax.seg.item) continue;
    const m = segMark(ax, s, h);
    if (m) marks.push(m);
  }
  for (const it of symbols) {
    const t = symbolMark(ax, it, h);
    if (t !== null && t >= -MARK_TOL && t <= ax.len + MARK_TOL) marks.push({ t, tick: true });
  }
  const good = marks.filter((m) => !m.seg || alone(m.seg, segs));
  const ticks = good.filter((m) => m.tick);
  const ts = (ticks.length >= 2 ? ticks : good).map((m) => m.t).sort((a, b) => a - b);
  return ts.filter((t, i) => i === 0 || t - (ts[i - 1] as number) > MARK_TOL);
}
