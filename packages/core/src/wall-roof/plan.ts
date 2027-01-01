// Stěna pod střechou v půdorysu (střechy S3, plán stěn Z6): rovina řezu protne jen část stěny, kde je
// vršek nad ní (štít uprostřed, nadezdívka nižší než rovina řezu je celá v pohledu). Proříznutá část se
// kreslí jako řez (výplň, šrafy, vrstvy), zbytek obrysem jako stěna pod rovinou řezu.
import { union } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from './attach.ts';
import { plateFillLayers } from './plate-fill.ts';
import { prismsAtLevel } from './prisms.ts';

const merged = (rings: readonly (readonly Vec2[])[]): Vec2[][] => {
  const [first, ...rest] = rings;
  return first ? union([{ outer: first, holes: [] }], rest).map((p) => [...p.outer]) : [];
};

function withLayers(geom: WallGeometry, layers: Vec2[][][]): WallGeometry | null {
  const keep = geom.layers.map((l, i) => ({ ...l, polygons: layers[i] ?? [] }));
  const outlines = merged(keep.flatMap((l) => l.polygons));
  if (!outlines.length) return null;
  return { ...geom, layers: keep.filter((l) => l.polygons.length), outlines, outline: outlines[0] ?? [] };
}

/**
 * Rozdělí geometrii připojené stěny podle roviny řezu (absolutní výška `level`): `cut` = proříznutá část,
 * `below` = část pod rovinou, `over` = část celá nad rovinou (šikmý spodek stěny vikýře). Stěna bez vazby na střechu → null (kreslí se celá podle wallCutRelation).
 */
export function wallRoofSplit(
  model: Model,
  wall: Wall,
  geom: WallGeometry,
  level: number,
): { cut: WallGeometry | null; below: WallGeometry | null; over: WallGeometry | null } | null {
  const h = wallHeight(model, wall);
  if (!h.roofTop || (level <= h.roofTop.min && !wall.roofBase)) return null;
  const above: Vec2[][][] = [];
  const below: Vec2[][][] = [];
  const over: Vec2[][][] = [];
  for (const l of geom.layers) {
    const prisms = wallLayerPrisms(model, wall, l.polygons, h.bottom, h.flatTop) ?? [];
    const s = prismsAtLevel(prisms, level);
    above.push(s.above);
    below.push(s.below);
    over.push(s.over);
  }
  // Nad korunou zdiva je kolem pozednice výplň.
  const fill = plateFillLayers(model, wall, geom, h.bottom, h.flatTop);
  const full = {
    ...geom,
    layers: [...geom.layers, ...fill.map(({ span }) => ({ span, polygons: [] }))],
  };
  above.push(...fill.map((x) => prismsAtLevel(x.prisms, level).above));
  return { cut: withLayers(full, above), below: withLayers(geom, below), over: withLayers(geom, over) };
}
