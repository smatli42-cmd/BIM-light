// Kolize nábytku (mezera z testu pult recepce přes MCP, 2026-12-18; vzor stair/clash.ts): skříň proti
// stěnám a proti jiné skříni téhož podlaží a varianty. Skříň = obálka jejích dílců (cabinetBox) v půdorysu
// × výška; stěna = obrys × výška. Dotyk (průnik do 2 mm) není kolize, horní skříňka nad spodní také ne.
// Dvě skříně se porovnávají po tělesech dílců (mezery recepce 3, bod 1): skříňka pod deskou stolu či pultu
// je běžná sestava, kolize je až průnik do nohy, boku nebo čela – a oprava posune jen o ten průnik.
// Oprava = posun skříně ven o hloubku průniku (cabinet.update › position). Jen čte model; nikdy nebrání.
import { add, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  area,
  boxesMeet,
  boxOfPts,
  clipConvex,
  inOpening,
  wallPlan,
  type Box2,
  type SolidPlan,
} from '../stair/clash-geom.ts';
import { allWalls } from '../wall/queries.ts';
import { boxOutline, cabinetBox, cabinetFrame, type CabinetFrame } from './frame.ts';
import { boardObstacles, fittingHits, turnedFittings } from './fitting-clash.ts';
import { flapHits, flapsOf } from './flap-clash.ts';
import { cabinetSolidPlans, partClashes } from './part-clash.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

export type CabinetClashKind = 'furnitureWall' | 'furnitureClash' | 'partClash';

export interface CabinetClash {
  readonly kind: CabinetClashKind;
  readonly cabinetId: Id;
  /** Stěna (furnitureWall), druhá skříň (furnitureClash) nebo tatáž skříň (partClash; kování i soused a stěna). */
  readonly otherId: Id;
  /** Hloubka průniku ve směru posunu ven (mm). */
  readonly depth: number;
  /** Střed průniku v půdorysu (mm). */
  readonly at: Vec2;
  readonly message: string;
  /** Oprava: posun skříně ven o hloubku průniku; náraz vlastního dílu uvnitř kusu ji nemá. */
  readonly fix?: { readonly command: 'cabinet.update'; readonly args: { cabinetId: Id; position: Vec2 } };
}

const TOL = 2;

interface CabPlan {
  readonly c: Cabinet;
  readonly f: CabinetFrame;
  readonly ring: Vec2[];
  readonly box: Box2;
  readonly z0: number;
  readonly z1: number;
  readonly key: string;
  /** Tělesa dílců v půdorysu (počítají se až při překryvu obálek). */
  readonly solids: () => SolidPlan[];
}

function cabPlan(m: Model, c: Cabinet): CabPlan {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const ring = boxOutline(f, k);
  return {
    c,
    f,
    ring,
    box: boxOfPts(ring),
    z0: f.z0 + k.z,
    z1: f.z0 + k.z + k.dz,
    key: JSON.stringify(c.variant),
    solids: once(() => cabinetSolids(m, c).flatMap(cabinetSolidPlans)),
  };
}

function once<T>(fn: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= fn());
}

const centroid = (p: readonly Vec2[]): Vec2 => ({
  x: p.reduce((s, q) => s + q.x, 0) / p.length,
  y: p.reduce((s, q) => s + q.y, 0) / p.length,
});
const span = (p: readonly Vec2[], n: Vec2) => {
  const d = p.map((q) => dot(q, n));
  return Math.max(...d) - Math.min(...d);
};
const label = (c: Cabinet) => `Skříň ${c.mark || c.name || c.id}`;
const r = (v: number) => Math.round(v);

function clash(
  kind: CabinetClashKind,
  a: CabPlan,
  otherId: Id,
  inter: Vec2[],
  away: Vec2,
  depth: number,
  what: string,
): CabinetClash {
  const position = add(a.c.position, mul(away, Math.ceil(depth)));
  return {
    kind,
    cabinetId: a.c.id,
    otherId,
    depth: r(depth),
    at: centroid(inter),
    message: `${label(a.c)} ${what} o ${r(depth)} mm`,
    fix: {
      command: 'cabinet.update',
      args: { cabinetId: a.c.id, position: { x: r(position.x), y: r(position.y) } },
    },
  };
}

/** Průnik do stěny: hloubka kolmo ke stěně, posun od stěny ke středu skříně. */
function wallClashes(m: Model, cabs: readonly CabPlan[], storeyId?: Id): CabinetClash[] {
  const walls = allWalls(m)
    .filter((w) => !storeyId || w.storeyId === storeyId)
    .map((w) => wallPlan(m, w));
  return cabs.flatMap((a) =>
    walls.flatMap((w) => {
      if (w.wall.storeyId !== a.c.storeyId || !boxesMeet(w.box, a.box)) return [];
      if (Math.min(a.z1, w.top) - Math.max(a.z0, w.bottom) <= 1) return [];
      const inter = clipConvex(w.outline, a.ring);
      if (inter.length < 3 || area(inter) < 100) return [];
      if (inOpening(m, w.wall, inter, a.z0, a.z1)) return [];
      const at = centroid(inter);
      let n = w.normalAt(at);
      if (dot(sub(centroid(a.ring), at), n) < 0) n = mul(n, -1);
      const depth = span(inter, n);
      return depth > TOL ? [clash('furnitureWall', a, w.wall.id, inter, n, depth, 'zasahuje do stěny')] : [];
    }),
  );
}

interface SolidHit {
  readonly inter: Vec2[];
  readonly depth: number;
  readonly away: Vec2;
}

const proj = (p: readonly Vec2[], n: Vec2) => {
  const d = p.map((q) => dot(q, n));
  return { lo: Math.min(...d), hi: Math.max(...d) };
};
const meet = (u: { lo: number; hi: number }, v: { lo: number; hi: number }) =>
  Math.min(u.hi, v.hi) - Math.max(u.lo, v.lo) > TOL;

/** Nejmenší posun skříně ve směru `n`, po kterém se žádné její těleso nepřekrývá s tělesy druhé skříně
 * (dvojice těles, které se potkají v kolmém směru i ve výšce). */
function clearShift(pairs: readonly (readonly [SolidPlan, SolidPlan])[], n: Vec2, side: Vec2): number {
  const iv = pairs
    .filter(([sa, sb]) => meet(proj(sa.hull, side), proj(sb.hull, side)))
    .map(([sa, sb]) => {
      const [pa, pb] = [proj(sa.hull, n), proj(sb.hull, n)];
      return { lo: pb.lo - pa.hi, hi: pb.hi - pa.lo };
    });
  const cands = [0, ...iv.map((i) => i.hi)].filter((x) => x >= 0).sort((x, y) => x - y);
  return cands.find((x) => iv.every((i) => x <= i.lo + TOL || x >= i.hi - TOL)) ?? Infinity;
}

/** Průnik těles dvou skříní (dotyk ne) a nejkratší posun skříně `a` po jejích osách, který ho odstraní. */
function solidHit(a: CabPlan, b: CabPlan): SolidHit | null {
  const pairs: (readonly [SolidPlan, SolidPlan])[] = [];
  let inter: Vec2[] | null = null;
  for (const sa of a.solids())
    for (const sb of b.solids()) {
      if (Math.min(sa.z1, sb.z1) - Math.max(sa.z0, sb.z0) <= 1) continue;
      pairs.push([sa, sb]);
      if (!boxesMeet(sa.box, sb.box)) continue;
      const x = clipConvex(sa.hull, sb.hull);
      if (x.length >= 3 && area(x) >= 100 && Math.min(span(x, a.f.ex), span(x, a.f.ey)) > TOL) inter ??= x;
    }
  if (!inter) return null;
  const dirs = [a.f.ex, mul(a.f.ex, -1), a.f.ey, mul(a.f.ey, -1)];
  const moves = dirs.map((n, i) => ({ away: n, depth: clearShift(pairs, n, i < 2 ? a.f.ey : a.f.ex) }));
  const best = moves.reduce((p, q) => (q.depth < p.depth ? q : p));
  return Number.isFinite(best.depth) ? { inter, ...best } : null;
}

/** Překryv dvou skříní po tělesech dílců; posune se pozdější skříň o hloubku průniku. */
function cabinetPairClashes(cabs: readonly CabPlan[]): CabinetClash[] {
  const out: CabinetClash[] = [];
  cabs.forEach((a, i) =>
    cabs.slice(0, i).forEach((b) => {
      if (a.c.storeyId !== b.c.storeyId || a.key !== b.key || !boxesMeet(a.box, b.box)) return;
      if (Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) <= 1) return;
      const env = clipConvex(a.ring, b.ring);
      if (env.length < 3 || area(env) < 100) return;
      const hit = solidHit(a, b);
      if (!hit) return;
      const what = `se překrývá se skříní ${b.c.mark || b.c.id}`;
      out.push(clash('furnitureClash', a, b.c.id, hit.inter, hit.away, hit.depth, what));
    }),
  );
  return out;
}

/** Kování na zvolené straně desky a otevřený výklop: naráží do dílců svého kusu, do stěn a do sousedních kusů. */
function fittingClashes(m: Model, cabs: readonly CabPlan[]): CabinetClash[] {
  const sided = cabs.filter((a) => turnedFittings(a.c).length || flapsOf(a.c).length);
  if (!sided.length) return [];
  const walls = allWalls(m).map((w) => wallPlan(m, w));
  return sided.flatMap((a) => {
    const near = cabs.filter((b) => b !== a && b.c.storeyId === a.c.storeyId && b.key === a.key);
    const around = [
      ...near.flatMap((b) => boardObstacles(b.c, b.solids(), false)),
      ...walls
        .filter((w) => w.wall.storeyId === a.c.storeyId)
        .flatMap((w) =>
          w.pieces.map((hull) => ({
            ...{ otherId: w.wall.id, name: 'stěny', hull, box: boxOfPts(hull), z0: w.bottom, z1: w.top },
          })),
        ),
    ];
    const own = turnedFittings(a.c).length ? boardObstacles(a.c, a.solids(), true) : [];
    return [
      ...fittingHits(a.c, [a.f.ex, a.f.ey], a.solids(), [...own, ...around]),
      ...flapHits(a.c, a.f, around),
    ];
  });
}

/** Kolize skříní se stěnami a mezi sebou (volitelně jen podlaží, jen jedna skříň). */
export function cabinetClashes(
  m: Model,
  opts: { storeyId?: Id | undefined; cabinetId?: Id | undefined } = {},
): CabinetClash[] {
  const cabs = Object.values(m.cabinets ?? {})
    .filter((c) => c.boards.length && c.status !== 'demolished')
    .filter((c) => !opts.storeyId || c.storeyId === opts.storeyId)
    .map((c) => cabPlan(m, c));
  const all = [
    ...wallClashes(m, cabs, opts.storeyId),
    ...cabinetPairClashes(cabs),
    ...cabs.flatMap((x) => partClashes(m, x.c)),
    ...fittingClashes(m, cabs),
  ];
  return opts.cabinetId
    ? all.filter((x) => x.cabinetId === opts.cabinetId || x.otherId === opts.cabinetId)
    : all;
}
