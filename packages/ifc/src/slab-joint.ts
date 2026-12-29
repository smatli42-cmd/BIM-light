// Uložení stropu ve stěně v IFC: stejné výřezy jako 3D, řez a výkazy (jádro junction/slab-wall.ts). Strop
// vyřízne ze stěny jádro a vrstvy na své straně, zateplení přes čelo naopak ořízne strop – beton v uložení je
// tak v souboru jen jednou. Prvek vyloučený z instance skupiny v souboru není, proto ani nic nevyřízne (jako
// ve výkazech).
import {
  aboveLevel,
  basePlane,
  capPrisms,
  difference,
  flatPlane,
  isExcluded,
  planePolygon,
  simplePieces,
  slabCutLevels,
  unionAll,
  wallGeometryBands,
  wallLayerPrisms,
  wallLayerSlabCuts,
  type Model,
  type PlanePolygon,
  type Prism,
  type Slab,
  type Vec2,
  type Wall,
  type WallGeometry,
  type WallHeight,
} from '@bim-light/core';
import type { IfcContext } from './context.ts';
import { en, type Raw } from './step.ts';

/** Část těla stěny se stejným půdorysem od `z0` do `z1` (mm nad ±0,000). */
export interface WallPart {
  readonly z0: number;
  readonly z1: number;
  readonly polygons: readonly PlanePolygon[];
}

/** Tenčí zbytek po odečtu obrysů je jen zaokrouhlení (mm²). */
const CRUMB = 100;
const area = (r: readonly Vec2[]) =>
  Math.abs(
    r.reduce((s, p, i) => {
      const q = r[(i + 1) % r.length] as Vec2;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;
const solid = (ps: readonly PlanePolygon[]) => ps.filter((p) => area(p.outer) > CRUMB);

/**
 * Tělo stěny po výškách, výškových pásech skladby a korunách napojených stěn (nad nižší sousední stěnou jde stěna
 * celou délkou, stejně jako ve 3D); bez uloženého stropu a se stejně vysokými sousedy jediná část.
 */
export function wallParts(m: Model, w: Wall, h: WallHeight): WallPart[] {
  return wallGeometryBands(m, w).flatMap((b) =>
    partsOf(m, w, b.geometry, b.band, Math.max(h.bottom, b.bottom), Math.min(h.top, b.top)),
  );
}

/** Části těla mezi `bottom` a `top`, kde má stěna jednu skladbu (výškový pás `band`). */
function partsOf(m: Model, w: Wall, g: WallGeometry, band: number, bottom: number, top: number): WallPart[] {
  const whole = g.outlines.filter((o) => o.length >= 3).map((outer) => ({ outer, holes: [] }));
  const cuts = g.layers.map((_, i) =>
    wallLayerSlabCuts(m, w.id, i, band).filter((c) => !isExcluded(m, c.by)),
  );
  const inner = cuts.flat().flatMap((c) => [c.bottom, c.top]);
  const zs = [bottom, ...inner.filter((z) => z > bottom + 0.01 && z < top - 0.01), top];
  // Dvě stejné výšky, které se liší jen zaokrouhlením, nejsou dvě části (část nulové výšky IFC nezná).
  const levels = zs.sort((a, b) => a - b).filter((z, i) => !i || z - (zs[i - 1] as number) > 0.01);
  return levels.slice(1).flatMap((z1, k): WallPart[] => {
    const z0 = levels[k] as number;
    const at = cuts.map((cs) => cs.filter((c) => c.bottom <= z0 + 0.01 && c.top >= z1 - 0.01));
    if (at.every((cs) => !cs.length)) return [{ z0, z1, polygons: whole }];
    const left = g.layers.map((l, i) =>
      difference(
        l.polygons.flatMap(planePolygon),
        (at[i] ?? []).map((c) => c.footprint),
      ),
    );
    const polygons = solid(left.reduce((a, b) => unionAll(a, b), []));
    return polygons.length ? [{ z0, z1, polygons }] : [];
  });
}

/** Hranol se šikmým spodkem (stěna vikýře) jen tam, kde je jeho vršek nad spodkem – jinak by zabral i pás nad sebou. */
function aboveBase(p: Prism): Prism[] {
  if (!p.base) return [p];
  const [t, b] = [p.top, basePlane(p)];
  const height = { a: t.a - b.a, b: t.b - b.b, c: t.c - b.c };
  return aboveLevel(planePolygon(p.polygon), height, 1).map((q) => ({ ...p, polygon: q.outer }));
}

/** Tělesa stěny pod střechou po výškách; null = stěna připojená není. */
export function roofedParts(m: Model, w: Wall, h: WallHeight): Prism[] | null {
  const parts = wallParts(m, w, h);
  const cut = parts.length > 1;
  const out: Prism[] = [];
  for (const { z0, z1, polygons } of parts) {
    const rings = polygons.flatMap(simplePieces);
    const prisms = wallLayerPrisms(m, w, rings, z0, Math.min(z1, h.flatTop));
    if (!prisms) return null;
    if (!cut) return prisms;
    const cap = capPrisms(prisms, z1);
    const top = flatPlane(z1);
    out.push(...cap.flat.map((polygon) => ({ polygon, bottom: z0, top })), ...cap.sloped.flatMap(aboveBase));
  }
  return out;
}

/** Půdorys desky po výškách bez vrstev stěn, které jdou přes její čelo (a bez ostrovů). */
export function slabLevelPlans(m: Model, s: Slab): WallPart[] {
  const whole = [{ outer: s.outline, holes: s.holes ?? [] }];
  const parts = slabCutLevels(m, s, (c) => !isExcluded(m, c.by)).map(({ z0, z1, footprints }) => {
    if (!footprints.length) return { z0, z1, polygons: whole };
    return {
      z0,
      z1,
      polygons: solid(difference(planePolygon(s.outline), [...(s.holes ?? []), ...footprints])),
    };
  });
  // Deska celá pod stěnami: raději celý obrys než prvek bez těla.
  return parts.some((p) => p.polygons.length) ? parts : parts.map((p) => ({ ...p, polygons: whole }));
}

/** Profil z obrysu s dírami; `point` zapíše bod půdorysu. */
export function profileOf(c: IfcContext, p: PlanePolygon, point: (q: Vec2) => Raw): Raw {
  const loop = (ring: readonly Vec2[]) => {
    const pts = ring.map(point);
    return c.w.add('IfcPolyline', [[...pts, pts[0] as Raw]]);
  };
  const outer = loop(p.outer);
  return p.holes.length
    ? c.w.add('IfcArbitraryProfileDefWithVoids', [en('AREA'), null, outer, p.holes.map(loop)])
    : c.w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, outer]);
}
