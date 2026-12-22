// Obrys desky pod stěnou se v půdorysu nekreslí (hlášení uživatele 2026-12-09; Revit / Archicad deska pod
// řezanou stěnou). Kus hrany je skrytý, když má z obou stran půdorys stěny, která desku převyšuje; v otvoru
// sahajícím k podlaze (dveře, průchod) deska vidět je. Počítá se z modelu, neukládá.
import { add, dist, mul, norm, segmentCuts, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { visibleWalls } from '../view/visible-walls.ts';
import { MAX_BUILDUP } from '../wall-height/base-slab.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { scopeOf, scopeShows } from '../layered/scope.ts';
import { filterLayers } from '../wall/draw-extras.ts';
import { allWallGeometry, type WallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { slabLevels } from './geometry.ts';
import type { Slab } from './types.ts';

/** Půdorys stěny, která může desku zakrýt: obrysy, jejich obálka, výška vršku a otvory. */
export interface WallCover {
  readonly wall: Wall;
  readonly outlines: readonly (readonly Vec2[])[];
  readonly box: Box;
  readonly top: number;
  readonly gaps: readonly { readonly outline: readonly Vec2[]; readonly bottom: number }[];
}

/** Obálka [minX, minY, maxX, maxY]. */
type Box = readonly [number, number, number, number];

const boxOf = (points: readonly Vec2[]): Box => {
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

const touches = (a: Box, b: Box) =>
  a[0] <= b[2] + 1 && b[0] <= a[2] + 1 && a[1] <= b[3] + 1 && b[1] <= a[3] + 1;

/** Odstup zkušebních bodů od hrany (mm). */
const SIDE = 0.5;

function coverOf(model: Model, walls: Model, wall: Wall, geom: WallGeometry): WallCover[] {
  try {
    const gaps = openingsOf(walls, wall.id)
      .filter((o) => o.kind !== 'niche')
      .map((o) => ({
        outline: openingFootprint(walls, o, wall, 0),
        bottom: openingLevels(walls, o, wall).bottom,
      }));
    const box = boxOf([...geom.outlines, ...gaps.map((g) => g.outline)].flat());
    return [{ wall, outlines: geom.outlines, box, top: wallHeight(model, wall).top, gaps }];
  } catch {
    // Vadná stěna nebo otvor nezakrývá nic; ohlásí je jejich vlastní kresba (draw-guard).
    return [];
  }
}

/**
 * Stěny, které pohled opravdu kreslí a které mohou desku zakrýt: v řezu nebo pod ním (stěny nad řezem
 * nezakrývají), neskryté (Skrýt v pohledu, izolace, skupina) a jen vrstvami, které ukazuje jejich
 * rozsah skladby (konstrukční zobrazení, layered/scope.ts).
 */
export function wallCovers(model: Model, view: View): WallCover[] {
  const vis = visibleWalls(model, view);
  const geoms = allWallGeometry(vis.model, view.storeyId, view.cutPlane);
  return vis.shown.flatMap(({ wall, g: gx }) => {
    const g = geoms.get(wall.id);
    if (!g || !viewShows(model, view, wall.id)) return [];
    const cut = wallCutRelation(model, wall, view.cutPlane);
    if (cut === 'above' || !scopeShows(model, wall, gx)) return [];
    const scope = scopeOf(gx, 'wall');
    if (!scope && cut === 'cut') return [];
    return coverOf(model, vis.model, wall, filterLayers(g, scope ?? 'all'));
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
  const box = boxOf([p, q]);
  const near = covers.filter((c) => touches(c.box, box));
  if (!near.length) return [[p, q]];
  const polys = near.flatMap((c) => [...c.outlines, ...c.gaps.map((g) => g.outline)]);
  const ts = [0, ...polys.flatMap((poly) => segmentCuts(p, q, poly)), 1].sort((a, b) => a - b);
  const at = (t: number) => add(p, mul(sub(q, p), t));
  const d = norm(sub(q, p));
  const n = { x: -d.y * SIDE, y: d.x * SIDE };
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const [a, b] = [at(ts[i] as number), at(ts[i + 1] as number)];
    if (dist(a, b) < SIDE) continue;
    const m = mul(add(a, b), 0.5);
    if (covered(add(m, n), near, top) && covered(sub(m, n), near, top)) continue;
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
