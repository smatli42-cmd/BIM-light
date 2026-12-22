// Pomůcky kolizního testu domu s podkrovím: tělesa nábytku a výseče dveří v půdorysu a volná plocha, kterou projde
// kruh daného průměru. Používají jen testy (loft-house*.test.ts); čtou hotový model, nic nemění.
import { cabinetFrame } from '../cabinet/frame.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { itemFrame } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { railingSolids } from '../railing/solids.ts';
import {
  area,
  boxesMeet,
  boxOfPts,
  clipConvex,
  hull,
  openingZone,
  solidPlan,
  wallPlan,
  type Box2,
  type SolidPlan,
} from '../stair/clash-geom.ts';
import { drawView } from '../view/draw-view.ts';
import { allWalls } from '../wall/queries.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { buildSample } from './build.ts';
import { LOFT_HOUSE } from './loft-house.ts';

export const model: Model = buildSample(LOFT_HOUSE, sequentialIds());

export const storeyNamed = (name: string): Id =>
  Object.values(model.storeys).find((s) => s.name === name)?.id ?? '';
export const elevation = (storeyId: Id): number => model.storeys[storeyId]?.elevation ?? 0;

/** Kus zařízení: tělesa dílců, obal v půdorysu a skříně nebo desky, do kterých je vestavěný. */
export interface Piece {
  readonly id: Id;
  readonly name: string;
  readonly storeyId: Id;
  readonly solids: readonly SolidPlan[];
  readonly ring: Vec2[];
  readonly box: Box2;
  readonly z0: number;
  readonly z1: number;
  /** Směr od zad k čelu. */
  readonly front: Vec2;
  /** Hostitelé: skříně pod deskou, skříň spotřebiče, deska dřezu. */
  readonly hosts: readonly Id[];
}

function piece(p: Pick<Piece, 'id' | 'name' | 'storeyId' | 'solids' | 'front' | 'hosts'>): Piece {
  const ring = hull(p.solids.flatMap((s) => s.hull));
  const [z0, z1] = [Math.min(...p.solids.map((s) => s.z0)), Math.max(...p.solids.map((s) => s.z1))];
  return { ...p, ring, box: boxOfPts(ring), z0, z1 };
}

const items = Object.values(model.items).map((it) => {
  const m = it.mount;
  const hosts = !m ? [] : m.kind === 'slot' ? [m.cabinetId] : Object.values(m.kind === 'face' ? m.host : {});
  return piece({
    ...{ id: it.id, storeyId: it.storeyId, name: model.itemTypes[it.typeId]?.name ?? '' },
    ...{ solids: itemSolids(model, it).map(solidPlan), front: itemFrame(model, it, 0).ey },
    hosts: hosts.filter((h): h is Id => typeof h === 'string'),
  });
});
const cabinets = Object.values(model.cabinets).map((c) => {
  const { ey } = cabinetFrame(model, c);
  return piece({
    ...{ id: c.id, storeyId: c.storeyId, name: `${c.mark} ${c.name}`, hosts: [] },
    ...{ solids: cabinetSolids(model, c).map(solidPlan), front: { x: -ey.x, y: -ey.y } },
  });
});
const worktops = Object.values(model.worktops).map((w) =>
  piece({
    ...{ id: w.id, storeyId: w.storeyId, name: w.name, hosts: w.cabinetIds, front: { x: 0, y: 0 } },
    solids: worktopSolids(model, w).map(solidPlan),
  }),
);
export const pieces: readonly Piece[] = [...items, ...cabinets, ...worktops];
export const pieceNamed = (name: string): Piece => {
  const p = pieces.find((x) => x.name.startsWith(name));
  if (!p) throw new Error(`Kus „${name}“ v domě není`);
  return p;
};

/** Hloubka překryvu dvou konvexních obrysů (mm): plocha průniku / jeho delší rozměr; dotyk = 0. */
export function depthOf(a: readonly Vec2[], b: readonly Vec2[]): number {
  const cut = clipConvex(a, b);
  if (cut.length < 3) return 0;
  const k = boxOfPts(cut);
  return area(cut) / Math.max(k.max.x - k.min.x, k.max.y - k.min.y, 1);
}

/** Překryv dvou kusů po dílcích (mm); 0 = nepotkají se v půdorysu nebo na výšku. */
export function clashDepth(a: Piece, b: Piece): number {
  if (!boxesMeet(a.box, b.box)) return 0;
  let worst = 0;
  for (const p of a.solids)
    for (const q of b.solids)
      if (boxesMeet(p.box, q.box) && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 2)
        worst = Math.max(worst, depthOf(p.hull, q.hull));
  return worst;
}

/** Zábradlí podlaží v půdorysu po dílech (sloupky, madlo, výplň). */
export const railings = (storeyId: Id): SolidPlan[] =>
  Object.values(model.railings).flatMap((r) => {
    const g = r.storeyId === storeyId ? railingGeometry(model, r) : 'jiné podlaží';
    return typeof g === 'string' ? [] : railingSolids(g.parts).map(solidPlan);
  });

const walls = allWalls(model);
export const wallPlans = walls.map((w) => wallPlan(model, w));
/** Otvory stěn s obdélníkem přes tloušťku zdi rozšířeným o `reach` na obě strany. */
export const openingZones = (storeyId: Id, reach: number) =>
  Object.values(model.openings).flatMap((o) => {
    const w = walls.find((x) => x.id === o.hostId);
    const z = w && w.storeyId === storeyId ? openingZone(model, o, w, reach) : null;
    return z ? [{ ...z, wall: w }] : [];
  });

const drawn = new Map<string, Primitive[]>();
/** Kresba uloženého pohledu podle jména. */
export function drawing(name: string): Primitive[] {
  const view = Object.values(model.views).find((v) => v.name === name);
  if (!view) throw new Error(`Pohled „${name}“ v domě není`);
  const hit = drawn.get(name) ?? [...drawView(model, view.id).primitives];
  drawn.set(name, hit);
  return hit;
}

/** Plocha otevírání dveří: výseč, kterou křídlo přejede (z oblouku otvírání v půdorysu). */
export const doorSwings = (plan: string): { id: Id; ring: Vec2[] }[] => {
  const of = (role: string) =>
    drawing(plan).filter((p) => p.kind === 'line' && p.source.role === role) as Extract<
      Primitive,
      { kind: 'line' }
    >[];
  return of('oblouk otvírání').map((arc) => {
    const id = arc.source.elementId ?? '';
    const leaf = of('křídlo dveří').filter((l) => l.source.elementId === id);
    return { id, ring: hull([...arc.points, ...leaf.flatMap((l) => l.points)]) };
  });
};
