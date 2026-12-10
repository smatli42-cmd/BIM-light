// Osazení skříně ke stěně (nástroj Skříň, příkaz cabinet.create s wallId): záda na líci stěny na straně
// bodu, osa x po stěně, bod = střed šířky skříně (Revit / Archicad: nábytek se natočí podle stěny).
import { dot, nearestOnPath, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';

export interface CabinetPlacement {
  readonly position: Vec2;
  readonly angle: number;
}

/** Poloha a natočení skříně šířky `width` a hloubky `depth` zády ke stěně u bodu `p`. */
export function againstWall(m: Model, w: Wall, p: Vec2, width: number, depth: number): CabinetPlacement {
  const s = lengthAt(w.path, p);
  const st = stationAt(w.path, s);
  const o = dot(sub(p, st.point), st.normal);
  const f = wallSection(m, w, undefined, fracAt(w, s)).faces;
  const face = Math.abs(o - f.ref) <= Math.abs(o - f.opp) ? f.ref : f.opp;
  const away = Math.sign(face - f.axis) || 1;
  // Osa y (dozadu) míří do stěny: ey = −normála ven; osa x = pravotočivě k ní (ey = levá normála ex).
  const ey = { x: -st.normal.x * away, y: -st.normal.y * away };
  const ex = { x: ey.y, y: -ey.x };
  const onFace = { x: st.point.x + st.normal.x * face, y: st.point.y + st.normal.y * face };
  return {
    position: {
      x: onFace.x - ex.x * (width / 2) - ey.x * depth,
      y: onFace.y - ex.y * (width / 2) - ey.y * depth,
    },
    angle: (Math.atan2(ex.y, ex.x) * 180) / Math.PI,
  };
}

/** Nejbližší stěna podlaží k bodu do vzdálenosti `reach` (mm od osy); jinak undefined. */
export function wallNear(m: Model, storeyId: Id, p: Vec2, reach: number): Wall | undefined {
  let best: { w: Wall; d: number } | undefined;
  for (const w of allWalls(m)) {
    if (w.storeyId !== storeyId || w.outline) continue;
    const d = nearestOnPath(w.path, p).distance;
    if (d <= reach && (!best || d < best.d)) best = { w, d };
  }
  return best?.w;
}

/** Dosah nástroje Skříň: stěna do této vzdálenosti od osy (mm) natočí skříň podle sebe. */
export const WALL_REACH = 800;

/**
 * Kam nástroj Skříň skříň postaví: u stěny (do WALL_REACH) zády k líci a natočenou podle ní, jinak volně
 * (bod = levý přední roh, natočení 0). Vrací i stěnu pro příkaz cabinet.create.
 */
export function placeCabinetAt(
  m: Model,
  storeyId: Id,
  p: Vec2,
  width: number,
  depth: number,
): CabinetPlacement & { wallId: Id | null } {
  const w = wallNear(m, storeyId, p, WALL_REACH);
  if (!w) return { position: p, angle: 0, wallId: null };
  return { ...againstWall(m, w, p, width, depth), wallId: w.id };
}
