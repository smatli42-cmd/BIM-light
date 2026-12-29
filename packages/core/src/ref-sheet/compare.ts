// Porovnání model × výkres (navrh-pdf-podklad 6.2, PM4): obrysy dílů z dotazu element.outline2d proti obrysům
// oblasti výkresu v rámci pohledu (skutečné mm). Spárování podle polohy a velikosti, pro pár největší
// odchylka hran a rozdíl obalu (u nesedícího páru i hrana a move = posun středu dílu na výkres), chybějící obrysy výkresu a přebývající díly modelu (at = střed v souřadnicích modelu), nejhorší pár slovy.
// Srovnání podle největších dílů (fronta-nalezu-2 PM5-11), viditelné kusy dílu zvlášť (PM5-12), chybějící
// obrysy jen v ploše prvku a nejvýš limit (PK-4).
import { maxOf, minOf } from '../geometry/long-list.ts';
import { cmpShape, maxDeviation, moveShape, type CmpShape, type CmpShapeIn } from './compare-shape.ts';
import { verdictOf } from './compare-verdict.ts';
import type { RefRect } from './types.ts';

export interface CmpModelPart extends CmpShapeIn {
  readonly partId: string;
  readonly name: string;
  readonly hidden?: boolean;
  /** Viditelná část částečně zakrytého dílu (PM5-7) – porovnává se místo celého obrysu; kusy zvlášť (PM5-12). */
  readonly visible?: CmpShapeIn & { readonly pieces?: readonly CmpShapeIn[] };
}
export interface CmpDrawingOutline extends CmpShapeIn {
  readonly id: number;
}
export interface CompareOptions {
  /** Pohled (plan → druhý rozměr je hloubka, jinak výška). */
  readonly view: string;
  /** Tolerance páru v mm (výchozí 3). */
  readonly tol?: number;
  /** 'auto' = výkres posunout na model (výchozí), 'frame' = věřit rámci. */
  readonly align?: 'auto' | 'frame';
  /** Nejvýš tolik chybějících obrysů ve výpisu (výchozí 30, PK-4). */
  readonly limit?: number;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const w = (b: RefRect) => b.x1 - b.x0;
const h = (b: RefRect) => b.y1 - b.y0;
const cx = (b: RefRect) => (b.x0 + b.x1) / 2;
const cy = (b: RefRect) => (b.y0 + b.y1) / 2;
const size = (b: RefRect) => `${r1(w(b))} × ${r1(h(b))}`;

interface Pair {
  readonly m: number;
  readonly d: number;
}

/** Cena páru (posun středů + rozdíl rozměrů), nebo null, když díl a obrys k sobě nepatří. */
const fits = (a: number, b: number) => Math.abs(a - b) <= Math.max(50, 0.25 * Math.max(a, b));
/** Díl a obrys podobné velikosti (bez ohledu na polohu). */
const sameSize = (m: RefRect, d: RefRect) => fits(w(m), w(d)) && fits(h(m), h(d));

function cost(m: RefRect, d: RefRect): number | null {
  if (!sameSize(m, d)) return null;
  const near = Math.hypot(cx(m) - cx(d), cy(m) - cy(d));
  const dims = Math.abs(w(m) - w(d)) + Math.abs(h(m) - h(d));
  return near <= Math.max(60, 0.25 * Math.max(w(m), h(m), w(d), h(d))) ? near + dims : null;
}

/** Spárování hladově od nejlevnějšího páru; každý díl i obrys nejvýš jednou. */
function match(model: readonly CmpShape[], drawing: readonly CmpShape[]): Pair[] {
  const all = model.flatMap((m, i) =>
    drawing.flatMap((d, j) => {
      const c = cost(m.box, d.box);
      return c === null ? [] : [{ m: i, d: j, c }];
    }),
  );
  all.sort((a, b) => a.c - b.c);
  const usedM = new Set<number>();
  const usedD = new Set<number>();
  return all.filter((p) => {
    if (usedM.has(p.m) || usedD.has(p.d)) return false;
    usedM.add(p.m);
    usedD.add(p.d);
    return true;
  });
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const area = (s: CmpShape) => w(s.box) * h(s.box);
type Shift = [number, number];
const centreShift = (m: RefRect, d: RefRect): Shift => [cx(m) - cx(d), cy(m) - cy(d)];

/**
 * Kandidáti posunu: 3 největší díly modelu na obrysy výkresu podobné velikosti; jinak největší na největší.
 * Stejné posuny se sloučí; je-li jich víc než 5, plně se zkusí jen 5 nejlepších z rychlého předvýběru.
 */
function candidates(model: readonly CmpShape[], drawing: readonly CmpShape[]): Shift[] {
  const big = (xs: readonly CmpShape[]) => [...xs].sort((a, b) => area(b) - area(a));
  const top = big(model).slice(0, 3);
  const out = top.flatMap((m) =>
    drawing.flatMap((d) => (sameSize(m.box, d.box) ? [centreShift(m.box, d.box)] : [])),
  );
  const [bm, bd] = [big(model)[0], big(drawing)[0]];
  if (!out.length) return !bm || !bd ? [] : [centreShift(bm.box, bd.box)];
  const uniq = [...new Map(out.map((s) => [s.map(Math.round).join(), s])).values()];
  return uniq.length <= FULL_TRIES ? uniq : preselect(model, drawing, uniq);
}

const FULL_TRIES = 5;
const GRID = 10;
const cell = (x: number, y: number) => `${Math.round(x / GRID)},${Math.round(y / GRID)}`;

/** Rychlý předvýběr: plocha modelu, jehož střed po posunu padne na střed obrysu výkresu (mřížka 10 mm). */
function preselect(model: readonly CmpShape[], drawing: readonly CmpShape[], shifts: Shift[]): Shift[] {
  const at = new Map<string, number>();
  for (const m of model)
    at.set(cell(cx(m.box), cy(m.box)), (at.get(cell(cx(m.box), cy(m.box))) ?? 0) + area(m));
  const quick = (s: Shift) => {
    const keys = new Set(drawing.map((d) => cell(cx(d.box) + s[0], cy(d.box) + s[1])));
    return [...keys].reduce((t, k) => t + (at.get(k) ?? 0), 0);
  };
  const ranked = shifts.map((s) => ({ s, q: quick(s) })).sort((a, b) => b.q - a.q);
  return ranked.slice(0, FULL_TRIES).map((r) => r.s);
}

/** Páry po posunu a jejich váha: plocha dílu modelu / (1 + zbytková odchylka středů v mm). */
function scored(model: readonly CmpShape[], drawing: readonly CmpShape[], s: Shift) {
  const moved = drawing.map((d) => moveShape(d, s[0], s[1]));
  const pairs = match(model, moved);
  const rest = (p: Pair) =>
    Math.hypot(...centreShift((model[p.m] as CmpShape).box, (moved[p.d] as CmpShape).box));
  return { pairs, score: pairs.reduce((t, p) => t + area(model[p.m] as CmpShape) / (1 + rest(p)), 0) };
}

/**
 * Posun výkresu na model (PM5-11): z kandidátů ten, při kterém sedí nejvíc plochy modelu; pak medián posunů
 * jen u velkých párů (aspoň 1/4 plochy největšího) – množství lamel nepřehlasuje desku.
 */
function alignShift(model: readonly CmpShape[], drawing: readonly CmpShape[]): Shift {
  const all = candidates(model, drawing).map((s) => ({ s, ...scored(model, drawing, s) }));
  const best = all.sort((a, b) => b.score - a.score)[0];
  if (!best?.pairs.length) return best?.s ?? [0, 0];
  const big = maxOf(best.pairs.map((p) => area(model[p.m] as CmpShape)));
  const used = best.pairs.filter((p) => area(model[p.m] as CmpShape) >= big / 4);
  const at = (p: Pair) => centreShift((model[p.m] as CmpShape).box, (drawing[p.d] as CmpShape).box);
  return [median(used.map((p) => at(p)[0])), median(used.map((p) => at(p)[1]))];
}

/** Slovní popis nejhoršího páru: „bok levý vlevo 40 mm (hrana 3)“. */
function worstText(view: string, name: string, m: RefRect, d: RefRect, dev: number, edge: number): string {
  const dx = cx(m) - cx(d);
  const dy = cy(m) - cy(d);
  const [down, up] = view === 'plan' ? ['vpředu', 'vzadu'] : ['dolů', 'nahoru'];
  const where =
    Math.abs(dx) >= Math.abs(dy)
      ? `${dx < 0 ? 'vlevo' : 'vpravo'} ${r1(Math.abs(dx))} mm`
      : `${dy < 0 ? down : up} ${r1(Math.abs(dy))} mm`;
  const shifted = Math.max(Math.abs(dx), Math.abs(dy)) >= dev / 2;
  const text = shifted ? where : `odchylka ${r1(dev)} mm`;
  return `${name} ${text}${edge ? ` (hrana ${edge})` : ''}`;
}

/** Viditelné díly; díl rozdělený zakrytím na víc kusů = každý kus zvlášť „jméno (část k)“ (PM5-12). */
function visibleParts(parts: readonly CmpModelPart[]): CmpModelPart[] {
  return parts
    .filter((p) => !p.hidden)
    .flatMap((p) =>
      (p.visible?.pieces ?? [p.visible ?? p]).map((v, k, all) =>
        all.length > 1
          ? { ...p, partId: `${p.partId}#${k + 1}`, name: `${p.name} (část ${k + 1})`, visible: v }
          : p,
      ),
    );
}

/** Obal modelu s okrajem (10 %, aspoň 100 mm): obrys výkresu mimo něj nepatří k prvku (PK-4). */
function areaOf(model: readonly CmpShape[]): (b: RefRect) => boolean {
  if (!model.length) return () => true;
  const x0 = minOf(model.map((s) => s.box.x0));
  const y0 = minOf(model.map((s) => s.box.y0));
  const x1 = maxOf(model.map((s) => s.box.x1));
  const y1 = maxOf(model.map((s) => s.box.y1));
  const e = Math.max(100, 0.1 * Math.max(x1 - x0, y1 - y0));
  return (b) => cx(b) >= x0 - e && cx(b) <= x1 + e && cy(b) >= y0 - e && cy(b) <= y1 + e;
}

/** Obrysy výkresu bez dílu (missing) a viditelné díly bez obrysu (extra), se středem v souřadnicích modelu. */
function unpaired(
  pairs: readonly { partId: string; outlineId: number }[],
  visible: readonly CmpModelPart[],
  model: readonly CmpShape[],
  outlines: readonly CmpDrawingOutline[],
  drawing: readonly CmpShape[],
) {
  const pairedD = new Set(pairs.map((p) => p.outlineId));
  const pairedM = new Set(pairs.map((p) => p.partId));
  const at = (b: RefRect) => [r1(cx(b)), r1(cy(b))];
  const inArea = areaOf(model);
  const loose = drawing.flatMap((d, j) => {
    const id = (outlines[j] as CmpDrawingOutline).id;
    return pairedD.has(id) ? [] : [{ outlineId: id, size: size(d.box), at: at(d.box), box: d.box }];
  });
  const missing = loose.filter((d) => inArea(d.box)).map(({ box: _b, ...d }) => d);
  const outside = loose.length - missing.length;
  const extra = visible.flatMap((p, i) => {
    const b = (model[i] as CmpShape).box;
    return pairedM.has(p.partId) ? [] : [{ partId: p.partId, name: p.name, size: size(b), at: at(b) }];
  });
  return { missing, extra, outside };
}

/** Porovnání obrysů modelu a výkresu (čistá funkce). */
export function compareOutlines(
  parts: readonly CmpModelPart[],
  input: readonly CmpDrawingOutline[],
  o: CompareOptions,
) {
  const outlines = input.filter((d) => d.points.length >= 2);
  const tol = o.tol ?? 3;
  const visible = visibleParts(parts);
  const model = visible.map((p) => cmpShape(p.visible ?? p));
  const raw = outlines.map(cmpShape);
  const [sx, sy] = o.align === 'frame' ? [0, 0] : alignShift(model, raw);
  const drawing = raw.map((d) => moveShape(d, sx, sy));
  const second = o.view === 'plan' ? 'depth' : 'height';
  const pairs = match(model, drawing).map((p) => {
    const mp = visible[p.m] as CmpModelPart;
    const mb = (model[p.m] as CmpShape).box;
    const db = (drawing[p.d] as CmpShape).box;
    const dev = maxDeviation(model[p.m] as CmpShape, drawing[p.d] as CmpShape);
    const base = { partId: mp.partId, name: mp.name, outlineId: (outlines[p.d] as CmpDrawingOutline).id };
    const dims = { width: [r1(w(mb)), r1(w(db))], [second]: [r1(h(mb)), r1(h(db))] };
    return { ...base, maxDev: r1(dev.dev), ...dims, ok: dev.dev <= tol, edge: dev.edge, mb, db };
  });
  const { missing, extra, outside } = unpaired(pairs, visible, model, outlines, drawing);
  const limit = o.limit ?? 30;
  const worstPair = [...pairs].sort((a, b) => b.maxDev - a.maxDev)[0];
  const worst =
    worstPair && worstPair.maxDev > tol
      ? worstText(o.view, worstPair.name, worstPair.mb, worstPair.db, worstPair.maxDev, worstPair.edge)
      : null;
  return {
    view: o.view,
    tol,
    shift: [r1(sx), r1(sy)],
    ...verdictOf(visible.length, outlines.length, pairs, missing.length + extra.length),
    maxDev: r1(Math.max(0, ...pairs.map((p) => p.maxDev))),
    pairs: pairs.map(({ mb, db, edge, ...p }) =>
      p.ok ? p : { ...p, edge, move: [r1(cx(db) - cx(mb)), r1(cy(db) - cy(mb))] },
    ),
    missing: missing.slice(0, limit),
    ...(missing.length > limit && { missingMore: missing.length - limit }),
    ...(outside && { outside }),
    extra,
    worst,
  };
}
