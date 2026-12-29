// Osazení skříně ke stěně (nástroj Skříň, příkaz cabinet.create s wallId): záda na líci stěny na straně
// bodu, osa x po stěně, bod = střed šířky skříně (Revit / Archicad: nábytek se natočí podle stěny).
import { dot, nearestOnPath, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import { wallHeight } from '../wall-height/resolve.ts';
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
  // Předstěna má do místnosti jen líc `ref`, zády stojí na stěně za sebou (zkušební stavby 5-8).
  const face = w.front || Math.abs(o - f.ref) <= Math.abs(o - f.opp) ? f.ref : f.opp;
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

/** Končí předstěna pod spodkem kusu `bottom` (mm nad podlažím)? Kus nad ní patří na stěnu za ní. */
const under = (m: Model, w: Wall, bottom: number) =>
  !!w.front && wallHeight(m, w).top <= (m.storeys[w.storeyId]?.elevation ?? 0) + bottom + 0.01;

/**
 * Nejbližší stěna podlaží k bodu do vzdálenosti `reach` (mm od osy); jinak undefined. Předstěnu, která končí pod
 * spodkem kusu `bottom`, přeskočí.
 */
export function wallNear(m: Model, storeyId: Id, p: Vec2, reach: number, bottom = 0): Wall | undefined {
  let best: { w: Wall; d: number } | undefined;
  for (const w of allWalls(m)) {
    if (w.storeyId !== storeyId || w.outline || under(m, w, bottom)) continue;
    const d = nearestOnPath(w.path, p).distance;
    // Předstěna má čáru na líci stěny za sebou: při stejné vzdálenosti platí ona, stojí blíž do místnosti.
    const nearer = !best || d < best.d - 0.01 || (d < best.d + 0.01 && !!w.front && !best.w.front);
    if (d <= reach && nearer) best = { w, d };
  }
  return best?.w;
}

/** Rozsah x části mnohoúhelníku v pruhu 0 < y < `depth`; undefined = do pruhu nezasahuje. */
function spanInStrip(ring: readonly Vec2[], depth: number): readonly [number, number] | undefined {
  const [y0, y1] = [1, depth - 1];
  const xs = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec2;
    const at = (y: number) => a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
    const cuts = [y0, y1].filter((y) => (a.y - y) * (b.y - y) < 0).map(at);
    return a.y >= y0 && a.y <= y1 ? [a.x, ...cuts] : cuts;
  });
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : undefined;
}

/**
 * Posun kusu podél stěny `back`, aby u rohu nevjel do boční stěny (zkouška 2026-12-28): zůstane mezi líci stěn
 * vlevo a vpravo od bodu. Širší kus, než je místo, a bod uvnitř boční stěny nechá, kde je.
 */
function cornerShift(
  m: Model,
  back: Wall,
  pl: CabinetPlacement,
  { width, depth, bottom }: { width: number; depth: number; bottom: number },
): Vec2 {
  const a = (pl.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  const loc = (q: Vec2) => {
    const d = sub(q, pl.position);
    return { x: dot(d, ex), y: ex.x * d.y - ex.y * d.x };
  };
  const mid = { x: pl.position.x + ex.x * (width / 2), y: pl.position.y + ex.y * (width / 2) };
  let [lo, hi] = [-Infinity, Infinity];
  for (const w of allWalls(m)) {
    if (w.id === back.id || w.storeyId !== back.storeyId || under(m, w, bottom)) continue;
    if (nearestOnPath(w.path, mid).distance > width / 2 + depth + WALL_REACH) continue;
    const span = spanInStrip(wallFootprint(m, w).map(loc), depth);
    if (!span) continue;
    if (span[1] <= width / 2) lo = Math.max(lo, span[1]);
    else if (span[0] >= width / 2) hi = Math.min(hi, span[0]);
    else return { x: 0, y: 0 };
  }
  const by = hi - lo < width - 0.01 ? 0 : Math.max(0, lo) + Math.min(0, hi - width);
  return { x: ex.x * by, y: ex.y * by };
}

/** Dosah nástroje Skříň: stěna do této vzdálenosti od osy (mm) natočí skříň podle sebe. */
export const WALL_REACH = 800;

/**
 * Kam nástroj Skříň skříň postaví: u stěny (do WALL_REACH) zády k líci a natočenou podle ní, jinak volně
 * (bod = levý přední roh, natočení 0). `bottom` = spodek kusu nad podlažím: nad nízkou předstěnou visí kus na stěně
 * za ní. Vrací i stěnu a bod pro příkaz cabinet.create.
 */
export function placeCabinetAt(
  m: Model,
  storeyId: Id,
  p: Vec2,
  width: number,
  depth: number,
  bottom = 0,
): CabinetPlacement & { wallId: Id | null; point: Vec2 } {
  const w = wallNear(m, storeyId, p, WALL_REACH, bottom);
  if (!w) return { position: p, angle: 0, wallId: null, point: p };
  const pl = againstWall(m, w, p, width, depth);
  const v = cornerShift(m, w, pl, { width, depth, bottom });
  const moved = (q: Vec2) => ({ x: q.x + v.x, y: q.y + v.y });
  return { ...pl, position: moved(pl.position), wallId: w.id, point: moved(p) };
}
