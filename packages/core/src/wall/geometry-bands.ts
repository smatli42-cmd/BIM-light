// Geometrie stěny po výškových pásech napojení (hlášení uživatele 2026-11-29, bod C): napojení platí jen ve
// výšce, kde jsou obě stěny. Hranice pásů = koruny a spodky napojených stěn uvnitř výšky stěny; v každém pásu
// se napojení spočítá bez stěn, které tam nejsou (junction/absent.ts). Čte 3D a řez; půdorys kreslí spodní
// pás (tam se stěny potkávají). Hranice jsou i mezi výškovými pásy skladby stěny a jejích sousedů (základ 10,
// band-model.ts): v každém úseku má každá stěna jednu skladbu. Jen výpočet, nic se neukládá (základ 4).
import type { Id } from '../ids/index.ts';
import { crossOther } from '../junction/solve.ts';
import { crossings, endNode, throughNodes } from '../junction/nodes.ts';
import type { Model } from '../model/types.ts';
import { MAX_BUILDUP, standsOnWall } from '../wall-height/base-slab.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { crownAtGable } from '../wall-roof/attach.ts';
import { bandIndexAtLevel, isStackedWall, modelAtLevel, wallAtBand } from './band-model.ts';
import { wallGeometry, type WallGeometry } from './geometry.ts';
import type { Wall } from './types.ts';

export interface WallBandGeometry {
  /** Spodek a vršek pásu nad ±0 (mm); krajní pásy jsou otevřené (−∞ / +∞). */
  readonly bottom: number;
  readonly top: number;
  /** Napojené stěny, které v pásu nejsou. */
  readonly absent: readonly Id[];
  readonly geometry: WallGeometry;
  /** Pořadí výškového pásu skladby stěny v tomto úseku. */
  readonly band: number;
  /** Model a stěna v této úrovni: z nich se počítají i otvory (jeden pás všude = původní objekty). */
  readonly model: Model;
  readonly wall: Wall;
}

const EPS = 1;

/** Stěny, se kterými je stěna napojená (konce, T, kříže). */
export function joinedWalls(model: Model, wall: Wall): Id[] {
  const ids = new Set<Id>();
  for (const end of ['start', 'end'] as const) {
    const n = endNode(model, wall.id, end);
    if (n.kind === 'group') n.arms.forEach((a) => ids.add(a.wallId));
    if (n.kind === 'tee') ids.add(n.hostId);
  }
  for (const n of throughNodes(model, wall.id)) if (n.kind === 'tee') ids.add(n.arm.wallId);
  for (const c of crossings(model, wall.id)) ids.add(crossOther(c, wall.id));
  ids.delete(wall.id);
  return [...ids].filter((id) => model.elements[id]?.category === 'wall');
}

/** Mění se skladba po výšce u stěny, nebo u některé napojené? (Výkaz a IFC pak počítají po úsecích.) */
export const hasBandParts = (model: Model, wall: Wall): boolean =>
  isStackedWall(model, wall) ||
  joinedWalls(model, wall).some((id) => isStackedWall(model, model.elements[id] as Wall));

const cache = new WeakMap<Model, Map<Id, WallBandGeometry[]>>();

/** Pásy geometrie stěny zdola nahoru; bez rozdílných výšek jeden pás (−∞, +∞) s běžnou geometrií. */
export function wallGeometryBands(model: Model, wall: Wall): WallBandGeometry[] {
  let byWall = cache.get(model);
  if (!byWall) cache.set(model, (byWall = new Map()));
  const hit = byWall.get(wall.id);
  if (hit) return hit;
  const own = wallHeight(model, wall);
  const joined = joinedWalls(model, wall);
  const stacked = [wall, ...joined.map((id) => model.elements[id] as Wall)].filter((w) =>
    isStackedWall(model, w),
  );
  const ranges = joined.map((id) => {
    const other = model.elements[id] as Wall;
    const h = wallHeight(model, other);
    // Příčka od nosné desky, obvodová zeď patra až na zdi pod ní: v tom pruhu pokračuje obvod zdí nižšího
    // podlaží, takže napojení platí i tam (jinak by příčka prošla do fasády – fronta-nalezu-2 DP-6).
    const gap = h.bottom - own.bottom;
    const carried = gap > EPS && gap <= MAX_BUILDUP && standsOnWall(model, other);
    return { id, bottom: carried ? own.bottom : h.bottom, top: crownAtGable(model, other, wall.id) ?? h.top };
  });
  const zs = [
    ...new Set(
      [
        ...ranges.flatMap((r) => [r.bottom, r.top]),
        ...stacked.flatMap((w) => wallHeight(model, w).bands.map((b) => b.top)),
      ].filter((z) => z > own.bottom + EPS && z < own.top - EPS),
    ),
  ].sort((a, b) => a - b);
  const bounds = [Number.NEGATIVE_INFINITY, ...zs, Number.POSITIVE_INFINITY];
  const out: WallBandGeometry[] = [];
  let before = '';
  for (let i = 0; i + 1 < bounds.length; i++) {
    const [lo, hi] = [bounds[i] as number, bounds[i + 1] as number];
    const mid = (Math.max(lo, own.bottom) + Math.min(hi, own.top)) / 2;
    const absent = ranges.filter((r) => r.bottom > mid || r.top < mid).map((r) => r.id);
    const prev = out[out.length - 1];
    const bands = stacked.map((w) => bandIndexAtLevel(model, w, mid)).join();
    if (prev && prev.absent.join() === absent.join() && before === bands) {
      out[out.length - 1] = { ...prev, top: hi };
      continue;
    }
    before = bands;
    const band = bandIndexAtLevel(model, wall, mid);
    const at = modelAtLevel(model, mid);
    const w = wallAtBand(model, wall, band);
    const geometry = wallGeometry(at, w, Number.NEGATIVE_INFINITY, new Set(absent));
    out.push({ bottom: lo, top: hi, absent, geometry, band, model: at, wall: w });
  }
  byWall.set(wall.id, out);
  return out;
}
