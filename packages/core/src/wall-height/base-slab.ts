// Stěna stojí na nosné desce (hlášení uživatele 2026-11-27; česká praxe, Revit „Připojit spodek / vršek“
// k desce, Archicad spodek a vršek stěny k desce). Počítá se, neukládá (základ 4); platí stejně pro řez,
// 3D i výkazy (všechny berou wallHeight):
// - Spodek: když je pod vázaným spodkem (čistá podlaha) jen skladba podlahy (do MAX_BUILDUP), stěna sahá
//   k hornímu líci nosné desky pod sebou; podlaha se k ní přisadí z obou stran (junction/slab-wall.ts).
//   Stěna, pod kterou v té výšce stojí jiná stěna (obvodová 1.NP přes čelo stropu), sjede jen k jejímu vršku.
// - Vršek: stěna „do podlaží + 1“, jejíž vršek leží ve skladbě podlahy nad nosnou deskou, končí na horním
//   líci desky (deska ji ve své výšce prořízne) – kromě míst, kde na ní stojí stěna z patra.
// - Jen prvky, které spolu stojí (fáze): zbouraný a nový prvek se neovlivňují.
// - „Deska pod stěnou“ = leží pod osou z obou stran (hlášení uživatele 2026-12-09): deska končící přesně na
//   ose stěnu nepodpírá; dvě desky stejné výšky, které se na ose stýkají, ano.
import { usableModel } from '../draw-guard/drawable.ts';
import { offsetPath, pointAt, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { pairMemo } from '../memo/by-inputs.ts';
import { countWork } from '../memo/work-counts.ts';
import { resolveHeight, type ResolvedHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import { NO_OPENINGS, wallGeometry } from '../wall/geometry.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { builtModel } from '../wall/built-model.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

/** Nejvyšší skladba podlahy, přes kterou stěna sjede k nosné desce (mm). */
export const MAX_BUILDUP = 300;
const SAMPLES = [0.5, 0.25, 0.75, 0.05, 0.95];
const EPS = 1e-6;
/** Odstup zkušebních bodů od osy (mm): na hraně obrysu by o „uvnitř“ rozhodovala náhoda. */
const SIDE = 1;

type Rings = readonly (readonly Vec2[])[];

interface Ctx {
  readonly m: Model;
  readonly slabs: readonly { slab: Slab; top: number; bottom: number }[];
  readonly walls: readonly Wall[];
  readonly h: Map<Id, ResolvedHeight>;
  readonly levels: Map<number, Wall[]>;
  readonly outlines: Map<Id, Rings>;
  readonly base: Map<Id, number>;
  readonly top: Map<Id, number>;
}

const ctxs = new WeakMap<Model, Ctx>();

/** Podklady výpočtu; kóta ani nábytek je nemění, platí tedy i pro model po takovém příkazu (fronta 11-2). */
function ctxOf(given: Model): Ctx {
  const m = builtModel(given);
  const hit = ctxs.get(m);
  if (hit) return hit;
  const slabs = allSlabs(m)
    .filter(isStructural)
    .map((slab) => ({ slab, ...slabLevels(m, slab) }));
  const c: Ctx = {
    m,
    slabs,
    // Vadná stěna (bez typu) ostatní nenese ani nezatěžuje – její tvar nejde spočítat.
    walls: allWalls(usableModel(m)),
    h: new Map(),
    levels: new Map(),
    outlines: new Map(),
    base: new Map(),
    top: new Map(),
  };
  ctxs.set(m, c);
  return c;
}

const memo = <T>(map: Map<Id, T>, id: Id, f: () => T): T => {
  const v = map.get(id);
  if (v !== undefined) return v;
  const r = f();
  map.set(id, r);
  return r;
};

const height = (c: Ctx, w: Wall) => memo(c.h, w.id, () => resolveHeight(c.m, w.height));

interface WallPoints {
  /** Body na ose stěny (referenční čára může ležet na líci = na hraně obrysu sousední stěny). */
  readonly axis: readonly Vec2[];
  /** Dvojice bodů těsně po obou stranách osy. */
  readonly sides: readonly (readonly [Vec2, Vec2])[];
}

/** Zkušební body závisí jen na stěně a jejím typu, platí proto i v dalších modelech. */
const pointsOf = pairMemo((w: Wall, types: Model['wallTypes']): WallPoints => {
  const { axis } = wallSection({ wallTypes: types } as Model, w).faces;
  const [mid, left, right] = [axis, axis - SIDE, axis + SIDE].map((o) => offsetPath(w.path, o)) as [
    Path,
    Path,
    Path,
  ];
  return {
    axis: SAMPLES.map((t) => pointAt(mid, t)),
    sides: SAMPLES.map((t) => [pointAt(left, t), pointAt(right, t)] as const),
  };
});

/**
 * Leží osa stěny `w` v půdorysu stěny `o`? Půdorys bez otvorů: s výchozí rovinou by se okno nad ní ptalo, jestli
 * rovina stěnu protíná – tedy na výšku, která se teprve počítá: nekonečná rekurze (fronta-nalezu-2 DP-1). Stěna
 * navíc stojí na zdi pod sebou i v místě okna.
 */
const onWall = (c: Ctx, w: Wall, o: Wall) =>
  axisOn(
    pointsOf(w, c.m.wallTypes),
    memo(c.outlines, o.id, () => wallGeometry(c.m, o, NO_OPENINGS).outlines),
  );

/** Obrys stěny, která se nezměnila, je týž objekt (junction/wall.ts), zkouší se tedy jen jednou. */
const axisOn = pairMemo((p: WallPoints, outlines: Rings) =>
  p.axis.some((q) => outlines.some((ol) => ol.length >= 3 && pointInPolygon(q, ol))),
);

const building = (m: Model, storeyId: Id) => m.storeys[storeyId]?.buildingId;

/** Které body po stranách osy leží v obrysu desky (vlevo, vpravo). */
const sidesIn = pairMemo((p: WallPoints, outline: Slab['outline']) => {
  const inside = (q: Vec2) => {
    countWork('slabUnderWall');
    return pointInPolygon(q, outline);
  };
  return p.sides.map(([a, b]) => [inside(a), inside(b)] as const);
});

/**
 * Nosné desky pod stěnou (stejná budova a varianta) s horním lícem od `from` do `to`; desky jiných podlaží se
 * vyřadí předem, zkouška bodů v obrysu je drahá.
 */
const slabsUnder = (c: Ctx, w: Wall, from: number, to: number) => {
  const near = c.slabs.filter(
    ({ slab, top }) =>
      top >= from - SIDE &&
      top <= to + SIDE &&
      slab.variant.kind === w.variant.kind &&
      canJoinStatus(slab.status, w.status) &&
      building(c.m, slab.storeyId) === building(c.m, w.storeyId),
  );
  if (!near.length) return near;
  const points = pointsOf(w, c.m.wallTypes);
  return near.filter((s) => {
    const own = sidesIn(points, s.slab.outline);
    const level = near.filter((o) => Math.abs(o.top - s.top) < EPS);
    const covered = (i: number, side: 0 | 1) => level.some((o) => sidesIn(points, o.slab.outline)[i]?.[side]);
    return own.some(([a, b], i) => (a || b) && covered(i, 0) && covered(i, 1));
  });
};

/** Ostatní stěny, které spolu stojí a jejichž spodek (podle vazby) leží od `from` do `to`. */
const others = (c: Ctx, w: Wall, from: number, to: number) =>
  [...byBottom(c)].flatMap(([bottom, walls]) =>
    bottom < from || bottom > to
      ? []
      : walls.filter(
          (o) => o.id !== w.id && o.variant.kind === w.variant.kind && canJoinStatus(o.status, w.status),
        ),
  );

/** Stěny podle spodku: dům má pár výšek, většina stěn tak odpadne bez procházení. */
function byBottom(c: Ctx): ReadonlyMap<number, readonly Wall[]> {
  if (!c.levels.size)
    for (const w of c.walls) {
      const { bottom } = height(c, w);
      const list = c.levels.get(bottom);
      if (list) list.push(w);
      else c.levels.set(bottom, [w]);
    }
  return c.levels;
}

/** Skutečný vršek stěny (mm nad ±0,000). */
export function wallTop(m: Model, w: Wall): number {
  const c = ctxOf(m);
  return memo(c.top, w.id, () => {
    const h = height(c, w);
    const tops = slabsUnder(c, w, h.top - MAX_BUILDUP, h.top)
      .filter((s) => s.top < h.top - EPS && s.top >= h.top - MAX_BUILDUP && s.bottom > h.bottom + EPS)
      .map((s) => s.top);
    if (!tops.length) return h.top;
    const slabTop = Math.max(...tops);
    const carried = others(c, w, slabTop - EPS, h.top + EPS).some((o) => onWall(c, w, o));
    return carried ? h.top : slabTop;
  });
}

/** Skutečný spodek stěny (mm nad ±0,000). */
export function wallBase(m: Model, w: Wall): number {
  const c = ctxOf(m);
  return memo(c.base, w.id, () => {
    const bottom = height(c, w).bottom;
    const tops = slabsUnder(c, w, bottom - MAX_BUILDUP, bottom)
      .map((s) => s.top)
      .filter((top) => top < bottom - EPS && top >= bottom - MAX_BUILDUP);
    if (!tops.length) return bottom;
    let res = Math.max(...tops);
    for (const o of others(c, w, -Infinity, bottom - EPS)) {
      const oTop = wallTop(m, o);
      if (oTop > res + EPS && onWall(c, w, o)) res = Math.min(bottom, oTop);
    }
    return res;
  });
}

/** Stojí stěna na vršku jiné stěny (zeď patra na zdi nižšího podlaží, která jde přes čelo stropu)? */
export function standsOnWall(m: Model, w: Wall): boolean {
  const c = ctxOf(m);
  const base = wallBase(m, w);
  return others(c, w, -Infinity, Infinity).some((o) => Math.abs(wallTop(m, o) - base) < 1 && onWall(c, w, o));
}
