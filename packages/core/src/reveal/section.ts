// Otvor s vrstvami v ostění proříznutý rovinou řezu (O1): přesná světlost v (u, z) výkresu – oblouk, šikmina
// i ozub bez schodů – a zalomené kousky vrstev v nadpraží, v parapetu i po stranách. Tvar dává ringAt (ring.ts).
import { difference, planePolygon, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { atFrame, lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { Wall } from '../wall/types.ts';
import type { Profile } from '../window/cut.ts';
import { boxInSection, rearInSection } from '../window/shading/section.ts';
import { planRing, type FillPlace } from '../window/place.ts';
import { openingReveal, type OpeningReveal } from './build.ts';
import { placeOf } from './place-of.ts';
import { columnAt, ringAt } from './ring.ts';
import { NO_INSET, type RevealKind } from './stack.ts';

/** Na kolik dílků se dělí úsek přímky řezu (křivé nadpraží, šikmý řez); zbytečné body se vypustí. */
const STEPS = 24;
const OUT = 1e-6;

/** Hodnota `t` mezi `a` a `b`, kde funkce `g` projde nulou (půlení). */
function crossing(g: (t: number) => number, a: number, b: number): number {
  const up = g(b) > g(a);
  let [lo, hi] = [a, b];
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (g(m) > 0 === up) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}

/** Místa úseku [u0, u1], kde se mění tvar: zlomy ostění a svislice vrcholů obrysu, mezi nimi dílky. */
function stops(pr: Profile, at: (u: number) => Vec2, u0: number, u1: number) {
  const us = Array.from({ length: STEPS + 1 }, (_, i) => u0 + ((u1 - u0) * i) / STEPS);
  const jumps: number[] = [];
  const bends: number[] = [];
  const scan = (g: (u: number) => number, out: number[]) => {
    for (let i = 0; i < STEPS; i++) {
      const [a, b] = [us[i] as number, us[i + 1] as number];
      if (g(a) > 0 !== g(b) > 0) out.push(crossing(g, a, b));
    }
  };
  for (const v of pr.breaks) scan((u) => at(u).y - v, jumps);
  const mid = clampV(pr, at((u0 + u1) / 2).y);
  for (const x of new Set(ringAt(pr, mid).map((q) => q.x))) scan((u) => at(u).x - x, bends);
  return { jumps: [u0, ...jumps.sort((a, b) => a - b), u1], inner: [...us, ...bends].sort((a, b) => a - b) };
}

const clampV = (pr: Profile, v: number) => Math.min(pr.thickness, Math.max(0, v));

/** Souvislé plochy světlosti mezi `a` a `b` (bez zlomu ostění uvnitř). */
function patch(pr: Profile, at: (u: number) => Vec2, us: readonly number[], bottom: number): Vec2[][] {
  const [a, b] = [us[0] as number, us.at(-1) as number];
  const nudge = Math.min(1e-4, (b - a) / 10);
  const cols = us.map((u) => {
    // Na krajích úseku platí ostění uvnitř úseku, ne za zlomem.
    const q = at(Math.min(b - nudge, Math.max(a + nudge, u)));
    const c = columnAt(ringAt(pr, clampV(pr, q.y)), q.x);
    return c && { u, lo: bottom + c[0], hi: bottom + c[1] };
  });
  const out: Vec2[][] = [];
  let run: { u: number; lo: number; hi: number }[] = [];
  for (const c of [...cols, null]) {
    if (c) run.push(c);
    else {
      if (run.length > 1)
        out.push(
          straightened([
            ...run.map((r) => ({ x: r.u, y: r.lo })),
            ...[...run].reverse().map((r) => ({ x: r.u, y: r.hi })),
          ]),
        );
      run = [];
    }
  }
  return out;
}

/** Bez vrcholů ležících na spojnici sousedů. */
function straightened(pts: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  pts.forEach((q, i) => {
    const a = out.at(-1) ?? (pts.at(-1) as Vec2);
    const b = pts[(i + 1) % pts.length] as Vec2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const off = Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / len;
    if (off > 1e-4 || dot(sub(q, a), sub(b, q)) < 0) out.push(q);
  });
  return out;
}

/** Světlost `pr` proříznutá rovinou řezu v hloubkách [v0, v1] (výchozí skrz celou stěnu). */
export function holeInSection(
  p: FillPlace,
  pr: Profile,
  f: SectionFrame,
  v0 = -pr.over[0],
  v1 = pr.thickness + pr.over[1],
): Vec2[][] {
  const reach = [0, pr.thickness, ...pr.samples].flatMap((v) => ringAt(pr, v).map((q) => q.x));
  const [x0, x1] = [Math.min(...reach) - OUT, Math.max(...reach) + OUT];
  const foot = planRing(p, [
    { x: x0, y: v0 },
    { x: x1, y: v0 },
    { x: x1, y: v1 },
    { x: x0, y: v1 },
  ]);
  return lineIntervals(f, [foot]).flatMap(([u0, u1]) => {
    const part = f.parts.find((k) => u0 >= k.u0 - 1e-6 && u1 <= k.u1 + 1e-6);
    const at = (u: number) => placeOf(p, atFrame(f, u, part?.d0 ?? 0));
    const { jumps, inner } = stops(pr, at, u0, u1);
    return jumps.slice(1).flatMap((b, i) => {
      const a = jumps[i] as number;
      if (b - a < 1e-3) return [];
      return patch(pr, at, [a, ...inner.filter((u) => u > a + 1e-6 && u < b - 1e-6), b], p.bottom);
    });
  });
}

/** Zalomené kousky vrstvy v řezu. */
export interface WrapInSection {
  readonly openingId: Id;
  readonly kind: RevealKind;
  readonly side: 'exterior' | 'interior';
  readonly shapes: readonly PlanePolygon[];
}

const filled = (rings: readonly Vec2[][]): PlanePolygon[] =>
  rings.reduce<PlanePolygon[]>((a, r) => unionAll(a, planePolygon(r)), []);

function wrapsOf(r: OpeningReveal, layer: number, f: SectionFrame): WrapInSection[] {
  return r.parts
    .filter((w) => w.layer === layer)
    .flatMap((w) => {
      const outer = filled(holeInSection(r.place, r.profile(w.from), f, w.v0, w.v1));
      const shapes = difference(outer, holeInSection(r.place, r.profile(w.to), f));
      return shapes.length ? [{ openingId: r.place.opening.id, kind: w.kind, side: w.side, shapes }] : [];
    });
}

/** Výřez kastlíku stínění; přiznaný kastlík stěnu neřeže. */
const boxHole = (r: OpeningReveal, f: SectionFrame): Vec2[][] =>
  r.shading?.cuts ? boxInSection(r.place, r.shading, f) : [];

/** Otvory stěny v rovině řezu pro jednotlivé vrstvy skladby. */
export interface OpeningsInSection {
  /** Díry ve vrstvě: světlost zmenšená o to, co vrstva v ostění zakrývá. */
  readonly holes: (layer: number) => Vec2[][];
  readonly wraps: (layer: number) => WrapInSection[];
  /** Izolace jiného materiálu za kastlíkem stínění. */
  readonly rear: ReturnType<typeof rearInSection>;
  /** Je v rovině otvor s vrstvami v ostění (kousky mohou být i tam, kde rovina vrstvu stěny neprotíná)? */
  readonly wrapped: boolean;
}

const niche = (model: Model, wall: Wall, f: SectionFrame, o: ReturnType<typeof openingsOf>[number]) => {
  const { bottom, top } = openingLevels(model, o, wall);
  return lineIntervals(f, [openingFootprint(model, o, wall)]).map(([a, b]) => [
    { x: a, y: bottom },
    { x: b, y: bottom },
    { x: b, y: top },
    { x: a, y: top },
  ]);
};

/** Volný prostor otvoru nebo niky v rovině řezu bez vrstev zalomených do ostění (výběr myší: vrstvy patří stěně). */
export function clearInSection(
  model: Model,
  wall: Wall,
  o: ReturnType<typeof openingsOf>[number],
  f: SectionFrame,
): PlanePolygon[] {
  const r = openingReveal(model, o, wall);
  if (!r) return filled(niche(model, wall, f, o));
  const own = filled([
    ...r.layers.flatMap((_, i) =>
      holeInSection(r.place, r.profile(r.stack.own[i] ?? NO_INSET), f, ...r.range(i)),
    ),
    ...boxHole(r, f),
  ]);
  const wraps = r.layers.flatMap((l) => wrapsOf(r, l.index, f)).flatMap((w) => w.shapes);
  return difference(
    own,
    wraps.map((s) => s.outer),
  );
}

export function openingsInSection(model: Model, wall: Wall, f: SectionFrame): OpeningsInSection {
  const niches: Vec2[][] = [];
  const reveals: OpeningReveal[] = [];
  for (const o of openingsOf(model, wall.id)) {
    const r = openingReveal(model, o, wall);
    if (!r) niches.push(...niche(model, wall, f, o));
    else if (lineIntervals(f, [openingFootprint(model, o, wall)]).length || r.shaped) reveals.push(r);
  }
  // Kastlík stínění leží celý před nosnou stěnou, stejný výřez tedy platí pro všechny vrstvy.
  const boxes = reveals.flatMap((r) => boxHole(r, f));
  return {
    holes: (layer) => [...reveals.flatMap((r) => revealCuts(r, f).hole(layer)), ...boxes, ...niches],
    wraps: (layer) => reveals.flatMap((r) => revealCuts(r, f).wraps(layer)),
    rear: reveals.flatMap((r) => (r.shading ? rearInSection(r.place, r.shading, f) : [])),
    wrapped: reveals.length > 0,
  };
}

/** Řezy jednoho ostění rovinou `f` po vrstvách. */
interface RevealCuts {
  readonly hole: (layer: number) => Vec2[][];
  readonly wraps: (layer: number) => WrapInSection[];
}
const cuts = new WeakMap<OpeningReveal, WeakMap<SectionFrame, RevealCuts>>();

/** Řez ostění se počítá jednou pro ostění a rovinu; nezměněné ostění je v dalším modelu týž objekt (build.ts). */
function revealCuts(r: OpeningReveal, f: SectionFrame): RevealCuts {
  const own = cuts.get(r) ?? new WeakMap<SectionFrame, RevealCuts>();
  cuts.set(r, own);
  const hit = own.get(f);
  if (hit) return hit;
  const inset = (layer: number) => r.stack.own[layer] ?? NO_INSET;
  const once = <T>(keyOf: (layer: number) => string, build: (layer: number) => T) => {
    const known = new Map<string, T>();
    return (layer: number): T => {
      const key = keyOf(layer);
      if (!known.has(key)) {
        countWork('sectionHole');
        known.set(key, build(layer));
      }
      return known.get(key) as T;
    };
  };
  const out: RevealCuts = {
    hole: once(
      (layer) => `${inset(layer).side}|${inset(layer).top}|${inset(layer).bottom}`,
      (layer) => holeInSection(r.place, r.profile(inset(layer)), f),
    ),
    wraps: once(String, (layer) => wrapsOf(r, layer, f)),
  };
  own.set(f, out);
  return out;
}
