// Posun kusů v řadě sestavy (maketa-menu-nabytku, etapa 6): výměna kusu se sousedem a místo pro novou skříňku. Řada =
// kusy ve stejné výšce, stejně natočené a s překrývající se hloubkou; linka do L jsou dvě řady. Konce řady i pracovní
// deska zůstanou na místě, co na skříňkách leží nebo je do desky vyříznuté, jde s nimi.
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { isDerivedCutout } from '../cutout/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { betweenOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import { boxIn } from '../worktop/runs.ts';
import type { Worktop } from '../worktop/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { assemblyMembers } from './members.ts';
import { rowOf } from './shared-range.ts';
import type { FurnitureAssembly } from './types.ts';

export interface RowPiece {
  readonly id: Id;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

const TOL = 1;
const sameWay = (a: Cabinet, b: Cabinet) => Math.abs(Math.sin(((a.angle - b.angle) * Math.PI) / 360)) < 1e-4;

/** Řada kusu `c` v jeho soustavě, zleva doprava při pohledu na čela. */
export function straightRow(m: Model, a: FurnitureAssembly, c: Cabinet): RowPiece[] {
  const f = cabinetFrame(m, c);
  const own = boxIn(m, c, f);
  return assemblyMembers(m, a)
    .filter((o) => sameWay(o, c) && rowOf(m, o) === rowOf(m, c))
    .map((o) => ({ id: o.id, ...boxIn(m, o, f) }))
    .filter((k) => k.y0 < own.y1 - TOL && k.y1 > own.y0 + TOL)
    .sort((p, q) => p.x0 - q.x0);
}

const along = (f: CabinetFrame, p: Vec2, dx: number): Vec2 => ({
  x: p.x + f.ex.x * dx,
  y: p.y + f.ex.y * dx,
});

/** Kusy posunuté po ose `f` o své dx. */
function moved(m: Model, f: CabinetFrame, by: ReadonlyMap<Id, number>): Model {
  const cabinets = { ...m.cabinets };
  for (const [id, dx] of by) {
    const c = cabinets[id];
    if (c && dx) cabinets[id] = { ...c, position: along(f, c.position, dx) };
  }
  return { ...m, cabinets };
}

/** Rohy desky v soustavě první skříňky: po jejím posunu zůstanou v půdorysu, kde byly. */
function withCorners(before: Model, after: Model, w: Worktop): Worktop {
  const [a, b] = [before, after].map((m) => m.cabinets[w.cabinetIds[0] as Id]);
  if (!w.corners || !a || !b) return w;
  const [f, g] = [cabinetFrame(before, a), cabinetFrame(after, b)];
  return {
    ...w,
    corners: w.corners.map((c) => ({ ...c, ...round(toLocal(g, toPlan(f, c.x, c.y))) })),
  };
}
const round = (p: Vec2) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });

const withCuts = (w: Worktop, by: (p: Vec2) => Vec2): Worktop =>
  w.cutouts?.some((c) => !isDerivedCutout(c))
    ? { ...w, cutouts: w.cutouts.map((c) => (isDerivedCutout(c) ? c : { ...c, ...by(c) })) }
    : w;

/** Vlastní kóty sestavy se měří od prvního kusu; po jeho posunu o `dx` zůstanou na místě. */
const withDims = (a: FurnitureAssembly, dx: number): FurnitureAssembly =>
  a.dims && dx
    ? { ...a, dims: a.dims.map((d) => ({ ...d, points: d.points.map((p) => ({ ...p, x: p.x - dx })) })) }
    : a;

type Swap = (id: Id) => Id;

/** Díly od–do a panely mezi kusy drží místo v řadě: vymění se jen kus, na který odkazují. */
function reboundParts(m: Model, a: FurnitureAssembly, swap: Swap): Model {
  const cabinets = { ...m.cabinets };
  for (const c of Object.values(m.cabinets)) {
    const s = c.shared;
    // Díl jen přes jeden kus patří tomu kusu a jde s ním.
    if (s?.assemblyId !== a.id || !(s.from ?? s.to) || s.from === s.to) continue;
    const ends = { ...(s.from && { from: swap(s.from) }), ...(s.to && { to: swap(s.to) }) };
    cabinets[c.id] = { ...c, shared: { ...s, ...ends } };
  }
  const items = { ...m.items };
  for (const it of Object.values(m.items)) {
    const b = betweenOf(it);
    if (!b) continue;
    const [p, q] = b.cabinets.map((id) => id && swap(id)) as [Id | null, Id | null];
    if (p !== b.cabinets[0] || q !== b.cabinets[1])
      items[it.id] = { ...it, mount: { ...b, cabinets: [p, q] } };
  }
  return { ...m, cabinets, items };
}

/** Kus `id` si vymění místo se sousedem vlevo (−1) nebo vpravo (+1); null = na té straně žádný kus řady není. */
export function swapInRow(m: Model, a: FurnitureAssembly, id: Id, side: -1 | 1): Model | null {
  const c = m.cabinets[id];
  if (!c) return null;
  const row = straightRow(m, a, c);
  const i = row.findIndex((k) => k.id === id);
  const other = row[i + side];
  const own = row[i];
  if (!own || !other) return null;
  const [l, r] = side < 0 ? [other, own] : [own, other];
  const f = cabinetFrame(m, c);
  // Levý kus skončí na pravém konci dvojice, pravý začne na levém; mezera mezi nimi zůstane.
  const by = new Map([
    [l.id, r.x1 - l.x1],
    [r.id, l.x0 - r.x0],
  ]);
  const swap: Swap = (x) => (x === l.id ? r.id : x === r.id ? l.id : x);
  const next = reboundParts(moved(m, f, by), a, swap);
  const over = (p: Vec2) => {
    const q = toLocal(f, p);
    const k = [l, r].find((x) => q.x >= x.x0 && q.x <= x.x1 && q.y >= x.y0 - 100 && q.y <= x.y1 + TOL);
    return k ? along(f, p, by.get(k.id) ?? 0) : p;
  };
  const worktops = Object.fromEntries(
    Object.values(m.worktops ?? {}).map((w) => {
      const mine = w.cabinetIds.some((x) => x === l.id || x === r.id);
      return [w.id, mine ? withCuts(withCorners(m, next, w), over) : w];
    }),
  );
  return withAxis({ ...next, worktops }, a, by, f);
}

/** Sestava s kótami přepočtenými po posunu prvního kusu. */
function withAxis(m: Model, a: FurnitureAssembly, by: ReadonlyMap<Id, number>, f: CabinetFrame): Model {
  const first = m.cabinets[a.memberIds[0] as Id];
  const dx = first ? (by.get(first.id) ?? 0) : 0;
  if (!first || !dx) return m;
  const g = cabinetFrame(m, first);
  const next = withDims(a, dx * (g.ex.x * f.ex.x + g.ex.y * f.ex.y));
  return { ...m, furnitureAssemblies: { ...m.furnitureAssemblies, [a.id]: next } };
}

/**
 * Místo šířky `width` vedle kusu `id`: kusy řady za ním se odsunou, s nimi výřezy a spoje desky (rohy srovná `carryCorners` po celé
 * změně). Vrací model a levou
 * hranu volného místa v soustavě kusu `id`. `resize` = místo vzniká změnou šířky toho kusu.
 */
export function openGap(
  m: Model,
  a: FurnitureAssembly,
  id: Id,
  side: 'left' | 'right',
  width: number,
  resize = false,
) {
  const c = m.cabinets[id] as Cabinet;
  const f = cabinetFrame(m, c);
  const row = straightRow(m, a, c);
  const own = row.find((k) => k.id === id) as RowPiece;
  const at = side === 'right' ? own.x1 : own.x0;
  const dx = side === 'right' ? width : -width;
  const beyond = (x: number) => (side === 'right' ? x > at + TOL : x < at - TOL);
  const by = new Map(row.filter((k) => k.id !== id && beyond((k.x0 + k.x1) / 2)).map((k) => [k.id, dx]));
  const next = moved(m, f, by);
  const shift = (p: Vec2) => {
    const q = toLocal(f, p);
    return beyond(q.x) && q.y > own.y0 - 500 && q.y < own.y1 + 100 ? along(f, p, dx) : p;
  };
  const worktops = Object.fromEntries(
    Object.values(m.worktops ?? {}).map((w) => {
      if (!w.cabinetIds.includes(id)) return [w.id, w];
      return [w.id, withJoints(m, withCuts(w, shift), toPlan(f, at, own.y0), width, resize)];
    }),
  );
  const x0 = side === 'right' ? at : at - width;
  return { model: withAxis({ ...next, worktops }, a, by, f), x0 };
}

/**
 * Rovné spoje za vloženým místem se posunou s deskou (měří se od levého konce po ose první skříňky). Při změně šířky
 * (`resize`) jde s hranou skříňky i spoj, který na ní leží; vedle nové skříňky zůstane.
 */
function withJoints(m: Model, w: Worktop, at: Vec2, width: number, resize: boolean): Worktop {
  const g = w.joints.length ? worktopGeometry(m, m.worktops[w.id] as Worktop) : null;
  const c = m.cabinets[w.cabinetIds[0] as Id];
  if (!g || !c) return w;
  const lo = Math.min(...g.outline.flatMap((o) => o.outer.map((p) => toLocal(g.axis, p).x)));
  const x = toLocal(g.axis, at).x - lo;
  return { ...w, joints: w.joints.map((j) => (j > x + (resize ? -TOL : TOL) ? j + width : j)) };
}

/** Kusy sestavy, do kterých kus `id` zasahuje (roh linky do L, protější řada). */
export function hitsOf(m: Model, a: FurnitureAssembly, id: Id): Cabinet[] {
  const c = m.cabinets[id] as Cabinet;
  const f = cabinetFrame(m, c);
  const own = boxIn(m, c, f);
  const z = (o: Cabinet) => {
    const k = cabinetBox(o);
    return [o.elevation + k.z, o.elevation + k.z + k.dz] as const;
  };
  const [z0, z1] = z(c);
  return assemblyMembers(m, a).filter((o) => {
    if (o.id === id) return false;
    const [k, [u0, u1]] = [boxIn(m, o, f), z(o)];
    const flat = k.x0 < own.x1 - TOL && k.x1 > own.x0 + TOL && k.y0 < own.y1 - TOL && k.y1 > own.y0 + TOL;
    return flat && u0 < z1 - TOL && u1 > z0 + TOL;
  });
}
