// Obrys desky pod stěnou se v půdorysu nekreslí (hlášení uživatele 2026-12-09; Revit / Archicad deska pod
// řezanou stěnou). Kus hrany je skrytý, když má z obou stran půdorys stěny, která desku převyšuje; v otvoru
// sahajícím k podlaze (dveře, průchod) deska vidět je. Počítá se z modelu, neukládá.
import { add, dist, mul, norm, segmentCuts, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { View } from '../view/types.ts';
import { visibleWalls } from '../view/visible-walls.ts';
import { MAX_BUILDUP } from '../wall-height/base-slab.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { slabLevels } from './geometry.ts';
import type { Slab } from './types.ts';

/** Půdorys stěny, která může desku zakrýt: obrysy, výška vršku a otvory (půdorys a spodní hrana). */
export interface WallCover {
  readonly wall: Wall;
  readonly outlines: readonly (readonly Vec2[])[];
  readonly top: number;
  readonly gaps: readonly { readonly outline: readonly Vec2[]; readonly bottom: number }[];
}

/** Odstup zkušebních bodů od hrany (mm). */
const SIDE = 0.5;

/** Stěny pohledu, které jsou v řezu nebo pod ním (stěny nad řezem desku nezakrývají). */
export function wallCovers(model: Model, view: View): WallCover[] {
  const vis = visibleWalls(model, view);
  const geoms = allWallGeometry(vis.model, view.storeyId);
  return vis.shown.flatMap(({ wall }) => {
    const g = geoms.get(wall.id);
    if (!g || wallCutRelation(model, wall, view.cutPlane) === 'above') return [];
    const gaps = openingsOf(vis.model, wall.id)
      .filter((o) => o.kind !== 'niche')
      .map((o) => ({
        outline: openingFootprint(vis.model, o, wall, 0),
        bottom: openingLevels(vis.model, o, wall).bottom,
      }));
    return [{ wall, outlines: g.outlines, top: wallHeight(model, wall).top, gaps }];
  });
}

/**
 * Zakrývá některá stěna bod? Obrysy stěny jsou v místě otvorů přerušené: pod otvorem s parapetem stěna desku
 * zakrývá dál, v otvoru sahajícím k podlaze (do skladby podlahy nad deskou) ne.
 */
const covered = (p: Vec2, covers: readonly WallCover[], floor: number) =>
  covers.some((c) => {
    const gap = c.gaps.find((g) => pointInPolygon(p, g.outline));
    return gap ? gap.bottom > floor + MAX_BUILDUP : c.outlines.some((o) => pointInPolygon(p, o));
  });

/** Viditelné kusy úsečky p → q. */
function visibleSegment(p: Vec2, q: Vec2, covers: readonly WallCover[], top: number): [Vec2, Vec2][] {
  const polys = covers.flatMap((c) => [...c.outlines, ...c.gaps.map((g) => g.outline)]);
  const ts = [0, ...polys.flatMap((poly) => segmentCuts(p, q, poly)), 1].sort((a, b) => a - b);
  const at = (t: number) => add(p, mul(sub(q, p), t));
  const d = norm(sub(q, p));
  const n = { x: -d.y * SIDE, y: d.x * SIDE };
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const [a, b] = [at(ts[i] as number), at(ts[i + 1] as number)];
    if (dist(a, b) < SIDE) continue;
    const m = mul(add(a, b), 0.5);
    if (covered(add(m, n), covers, top) && covered(sub(m, n), covers, top)) continue;
    const last = out[out.length - 1];
    if (last && dist(last[1], a) < SIDE) last[1] = b;
    else out.push([a, b]);
  }
  return out;
}

/**
 * Viditelné lomené čáry uzavřené smyčky `loop` desky `s`, nebo null, když ji nic nezakrývá (kreslí se celá).
 * Zakrýt může jen stěna, která desku převyšuje a stojí s ní zároveň (fáze).
 */
export function visibleLoop(
  model: Model,
  s: Slab,
  loop: readonly Vec2[],
  all: readonly WallCover[],
): Vec2[][] | null {
  const { top } = slabLevels(model, s);
  const covers = all.filter((c) => c.top > top + SIDE && canJoinStatus(s.status, c.wall.status));
  if (!covers.length) return null;
  const chains: Vec2[][] = [];
  let whole = true;
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length] as Vec2;
    const parts = visibleSegment(p, q, covers, top);
    const [first] = parts;
    if (parts.length !== 1 || !first || dist(first[0], p) > SIDE || dist(first[1], q) > SIDE) whole = false;
    for (const [a, b] of parts) {
      const last = chains[chains.length - 1];
      if (last && dist(last[last.length - 1] as Vec2, a) < SIDE) last.push(b);
      else chains.push([a, b]);
    }
  });
  return whole ? null : chains;
}
