// Porovnání model × výkres (navrh-pdf-podklad 6.2, PM4): obrysy dílů z dotazu element.outline2d proti obrysům
// oblasti výkresu v rámci pohledu (skutečné mm). Spárování podle polohy a velikosti, pro pár největší
// odchylka hran a rozdíl obalu (u nesedícího páru i hrana a move = posun středu dílu na výkres), chybějící obrysy výkresu a přebývající díly modelu (at = střed v souřadnicích modelu), nejhorší pár slovy.
import { cmpShape, maxDeviation, moveShape, type CmpShape, type CmpShapeIn } from './compare-shape.ts';
import type { RefRect } from './types.ts';

export interface CmpModelPart extends CmpShapeIn {
  readonly partId: string;
  readonly name: string;
  readonly hidden?: boolean;
  /** Viditelná část částečně zakrytého dílu (PM5-7) – porovnává se místo celého obrysu. */
  readonly visible?: CmpShapeIn;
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
function cost(m: RefRect, d: RefRect): number | null {
  const dw = Math.abs(w(m) - w(d));
  const dh = Math.abs(h(m) - h(d));
  const near = Math.hypot(cx(m) - cx(d), cy(m) - cy(d));
  const ok = (a: number, b: number, diff: number) => diff <= Math.max(50, 0.25 * Math.max(a, b));
  if (!ok(w(m), w(d), dw) || !ok(h(m), h(d), dh)) return null;
  return near <= Math.max(60, 0.25 * Math.max(w(m), h(m), w(d), h(d))) ? near + dw + dh : null;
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

/** Posun výkresu na model: největší obrysy na sebe, pak medián posunů spárovaných středů. */
function alignShift(model: readonly CmpShape[], drawing: readonly CmpShape[]): [number, number] {
  const big = (xs: readonly CmpShape[]) => [...xs].sort((a, b) => area(b) - area(a))[0];
  const bm = big(model);
  const bd = big(drawing);
  if (!bm || !bd) return [0, 0];
  const first: [number, number] = [cx(bm.box) - cx(bd.box), cy(bm.box) - cy(bd.box)];
  const moved = drawing.map((d) => moveShape(d, first[0], first[1]));
  const pairs = match(model, moved);
  const at = (p: Pair, f: (b: RefRect) => number) =>
    f(model[p.m]?.box ?? bm.box) - f(drawing[p.d]?.box ?? bd.box);
  return pairs.length ? [median(pairs.map((p) => at(p, cx))), median(pairs.map((p) => at(p, cy)))] : first;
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
  const missing = drawing.flatMap((d, j) => {
    const id = (outlines[j] as CmpDrawingOutline).id;
    return pairedD.has(id) ? [] : [{ outlineId: id, size: size(d.box), at: at(d.box) }];
  });
  const extra = visible.flatMap((p, i) => {
    const b = (model[i] as CmpShape).box;
    return pairedM.has(p.partId) ? [] : [{ partId: p.partId, name: p.name, size: size(b), at: at(b) }];
  });
  return { missing, extra };
}

/** Porovnání obrysů modelu a výkresu (čistá funkce). */
export function compareOutlines(
  parts: readonly CmpModelPart[],
  input: readonly CmpDrawingOutline[],
  o: CompareOptions,
) {
  const outlines = input.filter((d) => d.points.length >= 2);
  const tol = o.tol ?? 3;
  const visible = parts.filter((p) => !p.hidden);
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
  const { missing, extra } = unpaired(pairs, visible, model, outlines, drawing);
  const worstPair = [...pairs].sort((a, b) => b.maxDev - a.maxDev)[0];
  const worst =
    worstPair && worstPair.maxDev > tol
      ? worstText(o.view, worstPair.name, worstPair.mb, worstPair.db, worstPair.maxDev, worstPair.edge)
      : null;
  return {
    view: o.view,
    tol,
    shift: [r1(sx), r1(sy)],
    match: pairs.every((p) => p.ok) && !missing.length && !extra.length,
    maxDev: r1(Math.max(0, ...pairs.map((p) => p.maxDev))),
    pairs: pairs.map(({ mb, db, edge, ...p }) =>
      p.ok ? p : { ...p, edge, move: [r1(cx(db) - cx(mb)), r1(cy(db) - cy(mb))] },
    ),
    missing,
    extra,
    worst,
  };
}
