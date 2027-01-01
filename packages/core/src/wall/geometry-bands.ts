// Geometrie stěny po výškových pásech napojení (hlášení uživatele 2026-11-29, bod C): napojení platí jen ve
// výšce, kde jsou obě stěny. Hranice pásů = koruny a spodky napojených stěn uvnitř výšky stěny; v každém pásu
// se napojení spočítá bez stěn, které tam nejsou (junction/absent.ts; jen zdivo chybí: junction/bare.ts); stojí-li tam místo nich jiná stěna, konec
// dojde k jejímu líci (standing.ts). Čte 3D a řez; půdorys kreslí spodní
// pás (tam se stěny potkávají). Hranice jsou i mezi výškovými pásy skladby stěny a jejích sousedů (základ 10,
// band-model.ts): v každém úseku má každá stěna jednu skladbu. Jen výpočet, nic se neukládá (základ 4).
import type { Id } from '../ids/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import type { Model } from '../model/types.ts';
import { MAX_BUILDUP, standsOnWall } from '../wall-height/base-slab.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { bandIndexAtLevel, isStackedWall, modelAtLevel, wallAtBand } from './band-model.ts';
import { wallGeometry, type WallGeometry } from './geometry.ts';
import { bareTop, bottomBeside, cladOver, topBeside } from './presence.ts';
import { ringLevel, withRing } from '../ring-beam/level.ts';
import { absenceAt, standersAt } from './standing.ts';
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
  /** Úsek věnce (ring-beam/): nosná vrstva v něm má tento materiál místo svého. */
  readonly ring?: Id;
}

const EPS = 1;

/** Výšky napojených stěn a stěn, které u konců stojí nad nimi, a z nich hranice pásů. */
function limitsOf(model: Model, wall: Wall) {
  const own = wallHeight(model, wall);
  const ring = ringLevel(model, wall);
  const joined = joinedWalls(model, wall);
  const ranges = joined.map((id) => {
    const other = model.elements[id] as Wall;
    // Příčka od nosné desky, obvodová zeď patra až na zdi pod ní: v tom pruhu pokračuje obvod zdí nižšího
    // podlaží, takže napojení platí i tam (jinak by příčka prošla do fasády – fronta-nalezu-2 DP-6).
    const bottom = bottomBeside(model, other, wall);
    const gap = bottom - own.bottom;
    const carried = gap > EPS && gap <= MAX_BUILDUP && standsOnWall(model, other);
    const top = topBeside(model, other, wall);
    return { id, bottom: carried ? own.bottom : bottom, top, bare: bareTop(model, other, wall) ?? top };
  });
  const short = ranges.filter((r) => r.bottom > own.bottom + EPS || r.top < own.top - EPS).map((r) => r.id);
  const standers = standersAt(model, wall, new Set(short), joined);
  const near = [...new Set([...joined, ...standers.map((s) => s.id)])].map(
    (id) => model.elements[id] as Wall,
  );
  const stacked = [wall, ...near].filter((w) => isStackedWall(model, w));
  const zs = [
    ...new Set(
      [
        ...standers.flatMap((s) => [s.bottom, s.top]),
        ...ranges.flatMap((r) => [r.bottom, r.top, r.bare]),
        ...(ring ? [ring.bottom, ring.top] : []),
        ...stacked.flatMap((w) => wallHeight(model, w).bands.map((b) => b.top)),
      ].filter((z) => z > own.bottom + EPS && z < own.top - EPS),
    ),
  ].sort((a, b) => a - b);
  return { own, ranges, standers, stacked, zs, ring };
}

const cache = new WeakMap<Model, Map<Id, WallBandGeometry[]>>();

/** Pásy geometrie stěny zdola nahoru; bez rozdílných výšek jeden pás (−∞, +∞) s běžnou geometrií. */
export function wallGeometryBands(model: Model, wall: Wall): WallBandGeometry[] {
  let byWall = cache.get(model);
  if (!byWall) cache.set(model, (byWall = new Map()));
  const hit = byWall.get(wall.id);
  if (hit) return hit;
  const { own, ranges, standers, stacked, zs, ring } = limitsOf(model, wall);
  const bounds = [Number.NEGATIVE_INFINITY, ...zs, Number.POSITIVE_INFINITY];
  const clad = cladOver(model, ranges.map((r) => r.id)); // prettier-ignore
  const out: WallBandGeometry[] = [];
  let before = '';
  let key = '';
  for (let i = 0; i + 1 < bounds.length; i++) {
    const [lo, hi] = [bounds[i] as number, bounds[i + 1] as number];
    const mid = (Math.max(lo, own.bottom) + Math.min(hi, own.top)) / 2;
    const missing = ranges.filter((r) => r.bottom > mid || r.bare < mid).map((r) => r.id);
    const bare = ranges.filter((r) => r.bottom <= mid && r.top < mid && r.bare >= mid).map((r) => r.id);
    const absent = absenceAt(missing, standers, mid, bare, clad);
    const prev = out[out.length - 1];
    const inRing = ring && mid > ring.bottom && mid < ring.top ? ring.materialId : undefined;
    const bands = [inRing, ...stacked.map((w) => bandIndexAtLevel(model, w, mid))].join();
    if (prev && key === absent.key && before === bands) {
      out[out.length - 1] = { ...prev, top: hi };
      continue;
    }
    before = bands;
    key = absent.key;
    const band = bandIndexAtLevel(model, wall, mid);
    const at = modelAtLevel(model, mid);
    const w = wallAtBand(model, wall, band);
    const plain = wallGeometry(at, w, Number.NEGATIVE_INFINITY, absent);
    const geometry = inRing ? withRing(plain, inRing) : plain;
    const part = { bottom: lo, top: hi, absent: missing, geometry, band, model: at, wall: w };
    out.push(inRing ? { ...part, ring: inRing } : part);
  }
  byWall.set(wall.id, out);
  return out;
}
