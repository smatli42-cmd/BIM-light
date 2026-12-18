// Kolize nábytku (mezera z testu pult recepce přes MCP, 2026-12-18; vzor stair/clash.ts): skříň proti
// stěnám a proti jiné skříni téhož podlaží a varianty. Skříň = obálka jejích dílců (cabinetBox) v půdorysu
// × výška; stěna = obrys × výška. Dotyk (průnik do 2 mm) není kolize, horní skříňka nad spodní také ne.
// Oprava = posun skříně ven o hloubku průniku (cabinet.update › position). Jen čte model; nikdy nebrání.
import { add, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { area, boxesMeet, boxOfPts, clipConvex, wallPlan, type Box2 } from '../stair/clash-geom.ts';
import { allWalls } from '../wall/queries.ts';
import { boxOutline, cabinetBox, cabinetFrame, type CabinetFrame } from './frame.ts';
import type { Cabinet } from './types.ts';

export type CabinetClashKind = 'furnitureWall' | 'furnitureClash';

export interface CabinetClash {
  readonly kind: CabinetClashKind;
  readonly cabinetId: Id;
  /** Stěna (furnitureWall) nebo druhá skříň (furnitureClash). */
  readonly otherId: Id;
  /** Hloubka průniku ve směru posunu ven (mm). */
  readonly depth: number;
  /** Střed průniku v půdorysu (mm). */
  readonly at: Vec2;
  readonly message: string;
  /** Oprava: posun skříně ven o hloubku průniku. */
  readonly fix: { readonly command: 'cabinet.update'; readonly args: { cabinetId: Id; position: Vec2 } };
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
  };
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
      const at = centroid(inter);
      let n = w.normalAt(at);
      if (dot(sub(centroid(a.ring), at), n) < 0) n = mul(n, -1);
      const depth = span(inter, n);
      return depth > TOL ? [clash('furnitureWall', a, w.wall.id, inter, n, depth, 'zasahuje do stěny')] : [];
    }),
  );
}

/** Překryv dvou skříní: hloubka = menší průnik podél os pozdější skříně, ta se posune ven. */
function cabinetPairClashes(cabs: readonly CabPlan[]): CabinetClash[] {
  const out: CabinetClash[] = [];
  cabs.forEach((a, i) =>
    cabs.slice(0, i).forEach((b) => {
      if (a.c.storeyId !== b.c.storeyId || a.key !== b.key || !boxesMeet(a.box, b.box)) return;
      if (Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) <= 1) return;
      const inter = clipConvex(a.ring, b.ring);
      if (inter.length < 3 || area(inter) < 100) return;
      const dir = sub(centroid(a.ring), centroid(b.ring));
      const [ax, ay] = [span(inter, a.f.ex), span(inter, a.f.ey)];
      const axis = ax <= ay ? a.f.ex : a.f.ey;
      const depth = Math.min(ax, ay);
      if (depth <= TOL) return;
      const away = dot(dir, axis) < 0 ? mul(axis, -1) : axis;
      out.push(
        clash('furnitureClash', a, b.c.id, inter, away, depth, `se překrývá se skříní ${b.c.mark || b.c.id}`),
      );
    }),
  );
  return out;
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
  const all = [...wallClashes(m, cabs, opts.storeyId), ...cabinetPairClashes(cabs)];
  return opts.cabinetId
    ? all.filter((x) => x.cabinetId === opts.cabinetId || x.otherId === opts.cabinetId)
    : all;
}
