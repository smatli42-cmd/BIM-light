// Hranoly zdi pod pozednicí po zónách (plate-zone.ts): nosná vrstva rovně, vrstvy vně pod bednění, zbytek ke krokvím
// jako zeď bez pozednice; a výplň nad korunou nosné vrstvy kolem pozednice.
import { clipRect, difference, planePolygon, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { simplePieces } from '../section/pieces.ts';
import type { PlateZone } from './plate-zone.ts';
import { roofPrisms, type Prism } from './prisms.ts';
import { isSliver, type WallGap } from './stop-columns.ts';
import type { RoofFace } from './underside.ts';

interface Levels {
  readonly bottom: number;
  readonly flatTop: number;
  readonly offset: number;
}

type Rings = readonly (readonly Vec2[])[];

/** Kousky plochy po ořezu pruhem bez proužků u jeho hrany; vrstva sama tak tenká (fólie) zůstane. */
const rings = (polys: readonly PlanePolygon[], thin: boolean): Rings =>
  polys.filter((p) => thin || !isSliver(p)).flatMap(simplePieces);

const area = (polygons: Rings): PlanePolygon[] => {
  const [first, ...rest] = polygons.filter((p) => p.length >= 3);
  return first ? union(planePolygon(first), rest) : [];
};

const inside = (polys: readonly PlanePolygon[], strip: readonly Vec2[], thin: boolean) =>
  rings(clipRect(polys, strip), thin);

/**
 * Hranoly vrstvy nebo celé zdi `polygons`. `zone` = zóny vlastní pozednice, `gables` = izolace okapových zdí v rozích,
 * nad jejichž korunou zeď pokračuje (štít dojde v rohu pod bednění jako izolace vedle). `besidePlates` = výřezy, kde
 * pozednice zabírá jen svůj průřez (výplň kolem ní a obklad na volném konci zdi).
 */
export function platePrisms(
  faces: readonly RoofFace[],
  polygons: Rings,
  { bottom, flatTop, offset }: Levels,
  gaps: readonly WallGap[],
  zone: PlateZone | null,
  gables: readonly NonNullable<PlateZone['outer']>[],
  besidePlates: readonly WallGap[],
): Prism[] {
  const strips = [...(zone?.outer ? [zone.outer] : []), ...gables];
  if (!zone && !strips.length) return roofPrisms(faces, polygons, bottom, flatTop, offset, gaps);
  const out: Prism[] = [];
  let rest = area(polygons);
  const thin = rest.every(isSliver);
  // V rohu pod štítem je rovná jen nosná vrstva, izolace jde pod bednění i tam.
  const open = gaps.filter((g) => !g.corner);
  for (const s of strips) {
    out.push(...roofPrisms(s.faces, inside(rest, s.strip, thin), bottom, flatTop, offset, open));
    rest = difference(rest, [s.strip]);
  }
  if (zone) {
    for (const cap of zone.caps) {
      out.push(...roofPrisms(faces, inside(rest, cap, thin), bottom, flatTop, offset, besidePlates));
      rest = difference(rest, [cap]);
    }
    const flat = { polygon: zone.core, z: zone.z, over: Infinity };
    out.push(...roofPrisms(faces, inside(rest, zone.core, thin), bottom, flatTop, offset, [flat, ...gaps]));
    rest = difference(rest, [zone.core]);
  }
  return [...out, ...roofPrisms(faces, rings(rest, thin), bottom, flatTop, offset, gaps)];
}

/** Výplň mezi korunou nosné vrstvy a krokvemi kolem pozednice; `gaps` s pozednicí jen v jejím průřezu. */
export function fillPrisms(
  faces: readonly RoofFace[],
  polygons: Rings,
  { bottom, flatTop, offset }: Levels,
  gaps: readonly WallGap[],
  zone: PlateZone,
): Prism[] {
  const from = Math.max(bottom, zone.z);
  const own = difference(clipRect(area(polygons), zone.core), zone.caps);
  const made = roofPrisms(faces, rings(own, false), from, flatTop, offset, gaps);
  // Pod výplní je v témže místě nosná vrstva.
  return made.map((p) => ({ ...p, raised: true as const }));
}
