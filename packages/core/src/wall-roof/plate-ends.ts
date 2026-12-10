// Konec pozednice u štítu (hlášení uživatele 2026-11-29, bod D; tesařská praxe, Archicad / Revit „oříznout
// k prvku“): vodorovný trám na koruně zdi končí o vnitřní líc navazující stěny, která sahá výš než spodní líc
// trámu (štít, vyšší zeď); volitelný přesah ho prodlouží do zdi. Neřídí se tvarem napojení zdí pod ním.
// Výška navazující stěny se bere bez zarážek o trámy (jinak by se pozednice zastavila sama o sebe).
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallTop } from '../wall-height/base-slab.ts';
import { zAt } from './underside.ts';
import { wallRoofFaces } from './faces.ts';
import { wallLine } from '../wall/taper.ts';

const PARALLEL = Math.sin((15 * Math.PI) / 180);

/** Vršek stěny v bodě bez zarážek o trámy: líc připojené střechy (faces.ts) + odsazení, jinak výška stěny. */
export function wallTopAt(model: Model, w: Wall, q: Vec2): number {
  const flat = wallTop(model, w);
  if (!w.roofAttach) return flat;
  const f = (wallRoofFaces(model, w) ?? []).find((x) => pointInPolygon(q, x.polygon));
  return f ? zAt(f, q) + w.roofAttach.offset : flat;
}

/** Parametr t průsečíku polopřímky p + t·d s přímkou a + s·e (null = rovnoběžné). */
function hit(p: Vec2, d: Vec2, a: Vec2, e: Vec2): number | null {
  const den = cross(d, e);
  return Math.abs(den) < 1e-9 ? null : cross(sub(a, p), e) / den;
}

/** Líce přímé stěny napříč trámem: parametry vstupu a výstupu po ose trámu (null = trám stěnu nekříží). */
function crossing(model: Model, w: Wall, p: Vec2, d: Vec2): { near: number; far: number } | null {
  if (w.path.kind !== 'line') return null;
  const e = norm(sub(w.path.end, w.path.start));
  if (Math.abs(cross(d, e)) < PARALLEL) return null;
  const ts = (['ref', 'opp'] as const).map((face) => {
    const l = wallLine(model, w, (s) => s.faces[face]);
    return hit(p, d, l.start, norm(sub(l.end, l.start)));
  });
  if (ts.some((t) => t === null)) return null;
  const [near, far] = (ts as number[]).sort((x, y) => x - y) as [number, number];
  // Průsečík musí ležet u stěny (po její délce s rezervou na tloušťku napojené stěny).
  const q = { x: p.x + d.x * near, y: p.y + d.y * near };
  const along = dot(sub(q, w.path.start), e);
  const len = dist(w.path.start, w.path.end);
  const t = wallSection(model, w).thickness;
  return along > -2 * t && along < len + 2 * t ? { near, far } : null;
}

export interface PlateEnd {
  readonly point: Vec2;
  /** Stěna, o kterou konec dosedl (null = konec beze změny). */
  readonly wallId: Id | null;
}

/**
 * Konec trámu `to` (osa od `from`) zastavený o vnitřní líc vyšší navazující stěny: konec leží v tloušťce
 * stěny (mezi líci nebo na vzdáleném líci), stěna je napříč, spodek pod `zBottom` a vršek v místě nad ním
 * (mm nad ±0). `overhang` = o kolik trám vnikne za líc do zdi. `storeyId` null = stěny všech podlaží (krov
 * střechy: zdi pod ní mohou patřit nižšímu podlaží než střecha, rozhoduje jen výška).
 */
export function plateEnd(
  model: Model,
  storeyId: Id | null,
  from: Vec2,
  to: Vec2,
  zBottom: number,
  overhang = 0,
): PlateEnd {
  const len = dist(from, to);
  if (len < 1) return { point: to, wallId: null };
  const d = norm(sub(to, from));
  let best: { t: number; wallId: Id } | null = null;
  for (const w of allWalls(model)) {
    if ((storeyId && w.storeyId !== storeyId) || w.variant.kind !== 'main') continue;
    const c = crossing(model, w, from, d);
    if (!c || c.near <= 1 || c.near > len + 1 || c.far < len - 1) continue;
    const q = { x: from.x + d.x * c.near, y: from.y + d.y * c.near };
    if (resolveHeight(model, w.height).bottom > zBottom + 1 || wallTopAt(model, w, q) <= zBottom + 1)
      continue;
    if (!best || c.near < best.t) best = { t: c.near, wallId: w.id };
  }
  if (!best) return { point: to, wallId: null };
  const t = Math.min(best.t + overhang, len);
  return { point: { x: from.x + d.x * t, y: from.y + d.y * t }, wallId: best.wallId };
}
