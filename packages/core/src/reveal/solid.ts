// Ostění otvoru ve 3D (O1): výřez pro každou vrstvu stěny podle toho, kam v ostění sahá, a zalomené kousky vrstev
// jako uzavřená tělesa z materiálu své vrstvy. Kouty oblouku a šikminy vyplní window/cut-3d.ts. Z téhož výpočtu
// (build.ts) kreslí i půdorys a řez, tělesa bere i export IFC.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import { arcStep, densifyRing } from '../opening/jamb-map.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import type { FillCutter } from '../window/cut.ts';
import { shapedCuts3d, type EdgeMask, type WallFiller } from '../window/cut-3d.ts';
import { planPoint, planRing, type FillPlace } from '../window/place.ts';
import { isCorner, outward, prism } from '../window/solid-geom.ts';
import { openingReveal, type OpeningReveal, type RevealPart } from './build.ts';
import { aroundOpening, placeOf } from './place-of.ts';
import { depthSteps, ringAt } from './ring.ts';
import { NO_INSET, type Inset } from './stack.ts';

export interface RevealCuts3d {
  /** Hranoly výřezu pro vrstvu `layer` (index vrstvy jako ve wallGeometry). */
  readonly cutters: (layer: number) => readonly FillCutter[];
  readonly fillers: readonly WallFiller[];
  readonly edgeMask?: EdgeMask;
}

type P3 = [number, number, number];

/** Dva obrysy se stejným počtem bodů zhuštěné tak, aby sledovaly oblouk stěny. */
export function dense(p: FillPlace, outer: readonly Vec2[], inner: readonly Vec2[]) {
  const pairs = outer.map((q, i) => ({ o: q, i: inner[i] as Vec2 }));
  const mix = (a: Vec2, b: Vec2, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return densifyRing(
    pairs,
    arcStep(p.wall.path),
    (q) => q.o.x,
    (a, b, t) => ({ o: mix(a.o, b.o, t), i: mix(a.i, b.i, t) }),
  );
}

const onLine = (a: Vec2, b: Vec2, q: Vec2) =>
  Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) < 1e-3 * Math.hypot(b.x - a.x, b.y - a.y);

type Pair = { readonly o: Vec2; readonly i: Vec2 };

/** Uzavřený prstenec mezi vnějším a vnitřním obrysem v hloubkách `va`–`vb` (obrysy se po hloubce smí měnit). */
function tube(p: FillPlace, a: readonly Pair[], b: readonly Pair[], va: number, vb: number): number[] {
  const mesh: number[] = [];
  const w = (q: Vec2, v: number): P3 => {
    const pt = planPoint(p, q.x, v);
    return [pt.x, pt.y, p.bottom + q.y];
  };
  const quad = (q0: P3, q1: P3, q2: P3, q3: P3) => mesh.push(...q0, ...q1, ...q2, ...q0, ...q2, ...q3);
  // Hrana bez vrstvy: vnitřní obrys leží na vnějším.
  const bare = a.map((p0, k) => {
    const p1 = a[(k + 1) % a.length] as Pair;
    return onLine(p0.o, p1.o, p0.i) && onLine(p0.o, p1.o, p1.i);
  });
  a.forEach((p0, k) => {
    const n = (k + 1) % a.length;
    const [p1, q0, q1] = [a[n] as Pair, b[k] as Pair, b[n] as Pair];
    const strip = (x: Vec2, y: Vec2, x1: Vec2, y1: Vec2) => quad(w(x, va), w(y, va), w(y1, vb), w(x1, vb));
    // Podlaha dveří, parapet s deskou, nadpraží bez zateplení: prstenec je tu otevřený, zbudou jen paty sousedů.
    if (bare[k]) {
      const foot = (r: Pair) => Math.hypot(r.o.x - r.i.x, r.o.y - r.i.y) > 1e-6;
      if (!bare[(k || a.length) - 1] && foot(p0)) strip(p0.o, p0.i, q0.o, q0.i);
      if (!bare[n] && foot(p1)) strip(p1.i, p1.o, q1.i, q1.o);
      return;
    }
    strip(p0.o, p1.o, q0.o, q1.o);
    strip(p1.i, p0.i, q1.i, q0.i);
    quad(w(p0.o, va), w(p0.i, va), w(p1.i, va), w(p1.o, va));
    quad(w(q0.o, vb), w(q1.o, vb), w(q1.i, vb), w(q0.i, vb));
  });
  return outward(mesh);
}

/** Stejné obrysy (na setinu mm). */
export const same = (a: readonly Vec2[], b: readonly Vec2[]) =>
  a.length === b.length && a.every((q, i) => Math.hypot(q.x - (b[i]?.x ?? 0), q.y - (b[i]?.y ?? 0)) < 0.01);

/** Hrany líce zalomeného kousku: rohy po hloubce a obrys tam, kde se ostění láme nebo končí. */
function faceEdges(
  p: FillPlace,
  steps: readonly { a: Vec2[]; b: Vec2[]; va: number; vb: number }[],
  seam: number,
) {
  const edges: number[] = [];
  const w = (q: Vec2, v: number): P3 => {
    const pt = planPoint(p, q.x, v);
    return [pt.x, pt.y, p.bottom + q.y];
  };
  const loop = (pts: readonly Vec2[], v: number) =>
    densifyRing(
      pts,
      arcStep(p.wall.path),
      (q) => q.x,
      (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
    ).forEach((q, i, all) => edges.push(...w(q, v), ...w(all[(i + 1) % all.length] as Vec2, v)));
  steps.forEach((s, k) => {
    s.a.forEach((q, i) => {
      if (isCorner(s.a, i)) edges.push(...w(q, s.va), ...w(s.b[i] as Vec2, s.vb));
    });
    const [prev, next] = [steps[k - 1], steps[k + 1]];
    if (s.va !== seam && !(prev && same(prev.b, s.a))) loop(s.a, s.va);
    if (s.vb !== seam && !(next && same(next.a, s.b))) loop(s.b, s.vb);
  });
  return edges;
}

/** Kousky prstence mezi světlostmi `w.from` a `w.to` mezi zlomy ostění. */
function ringSteps(r: OpeningReveal, w: Pick<RevealPart, 'from' | 'to' | 'v0' | 'v1'>) {
  const [outer, inner] = [r.profile(w.from), r.profile(w.to)];
  const breaks = [...new Set([...outer.breaks, ...inner.breaks])].sort((a, b) => a - b);
  return depthSteps({ ...outer, breaks }, w.v0, w.v1).map(([va, vb]) => {
    const e = Math.min(1e-3, (vb - va) / 4);
    const at = (pr: typeof outer, v: number) => ringAt(pr, v);
    return {
      va,
      vb,
      oa: at(outer, va + e),
      ob: at(outer, vb - e),
      a: at(inner, va + e),
      b: at(inner, vb - e),
    };
  });
}

/** Uzavřené těleso prstence vrstvy v ostění (zalomený kousek i vrstva přetažená přes hranu otvoru ve své hloubce). */
export function ringMesh(r: OpeningReveal, w: Pick<RevealPart, 'from' | 'to' | 'v0' | 'v1'>): number[] {
  const p = r.place;
  return ringSteps(r, w).flatMap((s) => tube(p, dense(p, s.oa, s.a), dense(p, s.ob, s.b), s.va, s.vb));
}

function wrapFiller(r: OpeningReveal, w: RevealPart): WallFiller {
  const p = r.place;
  const steps = ringSteps(r, w);
  const mesh = ringMesh(r, w);
  return { layer: w.layer, mesh, edges: faceEdges(p, steps, seamOf(w)), reveal: w.kind };
}

/** Hloubka, kde zalomený kousek navazuje na svou vrstvu (čára se tam nekreslí). */
const seamOf = (w: RevealPart): number => (w.side === 'exterior' ? w.v0 : w.v1);

type Side = readonly [Vec2, Vec2];
const sides = (ring: readonly Vec2[]): Side[] => ring.map((a, i) => [a, ring[(i + 1) % ring.length] as Vec2]);

/** Skryje hranu vrstvy na styku s jejím zalomeným kouskem – omítka jde z líce do ostění plynule. */
function seamMask(r: OpeningReveal): EdgeMask | null {
  if (!r.parts.length) return null;
  const near = (q: Vec2, a: Vec2, b: Vec2) => {
    const d = { x: b.x - a.x, y: b.y - a.y };
    const t = Math.min(
      1,
      Math.max(0, ((q.x - a.x) * d.x + (q.y - a.y) * d.y) / (d.x * d.x + d.y * d.y || 1)),
    );
    return Math.hypot(q.x - a.x - d.x * t, q.y - a.y - d.y * t) < 0.5;
  };
  const seams = r.parts.map((w) => {
    const v = seamOf(w);
    const at = Math.min(w.v1 - 1e-3, Math.max(w.v0 + 1e-3, v));
    const [from, ring] = [sides(ringAt(r.profile(w.from), at)), sides(ringAt(r.profile(w.to), at))];
    // Kde vrstva do ostění nezachází (nahoře 0, parapet), nic nenavazuje a hrana zůstane.
    const still = ([a, b]: Side, i: number) => {
      const f = from[i];
      return !!f && near(a, ...f) && near(b, ...f);
    };
    return { v, edges: ring.filter((e, i) => !still(e, i)) };
  });
  const around = aroundOpening(r.place);
  return (q) => {
    if (!around(q[0], q[1])) return false;
    const at = placeOf(r.place, { x: q[0], y: q[1] });
    const z = { x: at.x, y: q[2] - r.place.bottom };
    return seams.some((s) => Math.abs(at.y - s.v) < 0.5 && s.edges.some((e) => near(z, ...e)));
  };
}

/** Obdélníkový výřez zmenšený o vrstvy v ostění. */
function boxCutter(p: FillPlace, inset: Inset, over: readonly [number, number]): FillCutter {
  const [x0, x1] = [inset.side, p.width - inset.side];
  return {
    footprint: planRing(p, [
      { x: x0, y: -over[0] },
      { x: x1, y: -over[0] },
      { x: x1, y: p.thickness + over[1] },
      { x: x0, y: p.thickness + over[1] },
    ]),
    bottom: p.bottom + inset.bottom,
    top: p.bottom + p.height - inset.top,
  };
}

/** Výřez kastlíku stínění ve vrstvách před nosnou stěnou a izolace jiného materiálu za ním. */
function boxCuts(r: OpeningReveal, c: RevealCuts3d): RevealCuts3d {
  const b = r.shading;
  if (!b?.cuts) return c;
  const p = r.place;
  const { materialId } = b.values;
  const [x0, x1] = b.length;
  const back = materialId && b.rear > 1e-3 ? b.core : b.depth[1];
  const ring = [x0, x1].map((x) => ({ x, y: b.depth[0] }));
  const footprint = planRing(p, [...ring, { x: x1, y: back }, { x: x0, y: back }]);
  const cut: FillCutter = { footprint, bottom: p.bottom + b.bottom, top: p.bottom + b.top };
  const touched = (i: number) => r.range(i)[0] < back - 1e-3 && r.range(i)[1] > b.depth[0] + 1e-3;
  const behind = r.layers.findIndex((_, i) => touched(i) && r.range(i)[1] > back - 1e-3);
  const layer = r.layers[behind]?.index;
  const outline = [b.bottom, b.top].flatMap((y, k) => (k ? [x1, x0] : [x0, x1]).map((x) => ({ x, y })));
  const rear =
    materialId && layer !== undefined && back > b.depth[1]
      ? [{ layer, materialId, ...prism(p, outline, b.depth[1], back) }]
      : [];
  return {
    ...c,
    cutters: (i) => {
      const own = c.cutters(i);
      return touched(r.layers.findIndex((l) => l.index === i)) ? [...own, cut] : own;
    },
    fillers: [...c.fillers, ...rear],
  };
}

/** Výřez otvoru a výplně z materiálu vrstev pro 3D tělesa stěny. */
export function openingCuts3d(model: Model, o: Opening, wall: Wall): RevealCuts3d {
  const r = openingReveal(model, o, wall);
  const c = revealCuts3d(model, o, wall, r);
  return r ? boxCuts(r, c) : c;
}

function revealCuts3d(model: Model, o: Opening, wall: Wall, r: OpeningReveal | null): RevealCuts3d {
  if (!r) {
    const cut = [{ footprint: openingFootprint(model, o, wall), ...openingLevels(model, o, wall) }];
    return { cutters: () => cut, fillers: [] };
  }
  const wraps = r.parts.map((w) => wrapFiller(r, w));
  const seams = seamMask(r);
  if (r.shaped) {
    const c = shapedCuts3d(
      r.place,
      r.layers.map((l, i) => ({
        layer: l.index,
        range: r.range(i),
        profile: r.profile(r.stack.own[i] ?? NO_INSET),
      })),
    );
    const masks = [c.edgeMask, seams].filter((m): m is EdgeMask => !!m);
    return {
      cutters: c.cutters,
      fillers: [...c.fillers, ...wraps],
      ...(masks.length ? { edgeMask: (q) => masks.some((m) => m(q)) } : {}),
    };
  }
  const { over } = r.profile(NO_INSET);
  const cuts = r.stack.own.map((own) => [boxCutter(r.place, own, over)]);
  return { cutters: (i) => cuts[i] ?? [], fillers: wraps, ...(seams ? { edgeMask: seams } : {}) };
}
