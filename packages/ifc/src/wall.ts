// Stěna v IFC: IfcWall s osou (Axis), tělem vytaženým z obrysu po napojení (Body), skladbou
// (IfcMaterialLayerSetUsage), stavem a vlastnostmi (Pset_WallCommon, plán stěn Z7). Tělo je stěna bez otvorů; otvory ji
// vyříznou přes IfcRelVoidsElement (Z4). Osa obloukové stěny je IfcTrimmedCurve na IfcCircle (Z5);
// obrys těla je lomená čára po společné mřížce oblouku (chyba do 0,5 mm).
import {
  arcData,
  isWallFront,
  leftNormal,
  norm,
  referenceDepth,
  sub,
  tessellate,
  wallHeight,
  wallQuantities,
  zAt,
  baseAt,
  type Model,
  type Vec2,
  type Wall,
  type WallType,
  wallProperties,
} from '@bim-light/core';
import { facetedBrep } from './brep.ts';
import { placement, point2, type IfcContext, placement3 } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { constituents, exportBand, type TypeRefs } from './materials.ts';
import { writeOpenings, type WrittenOpenings } from './opening.ts';
import { predefined, writeOccurrencePset } from './pset.ts';
import { profileOf, roofedParts, wallParts } from './slab-joint.ts';
import { bool, en, str, type Raw } from './step.ts';

/** Převod bodu půdorysu do místních souřadnic stěny (počátek = začátek, osa X = směr stěny). */
function localFrame(w: Wall) {
  const dx = norm(sub(w.path.end, w.path.start));
  const dy = leftNormal(dx);
  const to = (p: Vec2): [number, number] => {
    const v = sub(p, w.path.start);
    return [v.x * dx.x + v.y * dx.y, v.x * dy.x + v.y * dy.y];
  };
  return { dx, to };
}

const polyline = (c: IfcContext, pts: readonly [number, number][]): Raw =>
  c.w.add('IfcPolyline', [pts.map(([x, y]) => point2(c.w, x, y))]);

/** Osa: úsečka jako lomená čára, oblouk jako oříznutá kružnice (smysl podle směru kreslení). */
function axisCurve(c: IfcContext, w: Wall, to: (p: Vec2) => [number, number]): Raw {
  const p = w.path;
  if (p.kind !== 'arc' || Math.abs(p.bulge) < 1e-9) return polyline(c, tessellate(p).map(to));
  const a = arcData(p);
  const [cx, cy] = to(a.center);
  const circle = c.w.add('IfcCircle', [
    c.w.add('IfcAxis2Placement2D', [point2(c.w, cx, cy), null]),
    a.radius,
  ]);
  const trim = (q: Vec2) => {
    const [x, y] = to(q);
    return [point2(c.w, x, y)];
  };
  return c.w.add('IfcTrimmedCurve', [circle, trim(p.start), trim(p.end), bool(a.sweep > 0), en('CARTESIAN')]);
}

/** Stěna pod střechou (střechy S3): hranoly pod rovinami střechy jako IfcFacetedBrep (místní souřadnice). */
function roofBody(c: IfcContext, m: Model, w: Wall, to: (p: Vec2) => [number, number]): Raw | 'nic' | null {
  if (!w.roofAttach && !w.roofBase) return null;
  const h = wallHeight(m, w);
  const prisms = roofedParts(m, w, h);
  if (!prisms) return null;
  const local = (p: Vec2, z: number) => {
    const [x, y] = to(p);
    return { x, y, z: z - h.bottom };
  };
  const solids = prisms.map((p) =>
    facetedBrep(c, {
      bottom: p.polygon.map((q) => local(q, baseAt(p, q))),
      top: p.polygon.map((q) => local(q, Math.max(baseAt(p, q), zAt(p.top, q)))),
    }),
  );
  if (!solids.length) return 'nic';
  return c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), solids]);
}

function shape(c: IfcContext, m: Model, w: Wall): Raw {
  const { to } = localFrame(w);
  const axis = axisCurve(c, w, to);
  const axisRep = c.w.add('IfcShapeRepresentation', [c.axis, str('Axis'), str('Curve2D'), [axis]]);
  const roofed = roofBody(c, m, w, to);
  // Stěna, ze které nic nezbylo (celá nad střechou, pohlcená sousedy): jen osa, prázdné těleso IFC nezná.
  if (roofed === 'nic') return c.w.add('IfcProductDefinitionShape', [null, null, [axisRep]]);
  if (roofed) return c.w.add('IfcProductDefinitionShape', [null, null, [axisRep, roofed]]);
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const h = wallHeight(m, w);
  // Otvory obrys nepřeruší, řeže je IfcOpeningElement; uložený strop dělí tělo po výšce (slab-joint.ts).
  const solids = wallParts(m, w, h).flatMap(({ z0, z1, polygons }) => {
    const at = z0 > h.bottom ? placement3(c, z0 - h.bottom) : c.origin;
    return polygons.map((p) =>
      c.w.add('IfcExtrudedAreaSolid', [profileOf(c, p, (q) => point2(c.w, ...to(q))), at, up, z1 - z0]),
    );
  });
  if (!solids.length) return c.w.add('IfcProductDefinitionShape', [null, null, [axisRep]]);
  const bodyRep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), solids]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [axisRep, bodyRep]]);
}

/** Podíly vrstev všech pásů typu na objemu stěny, stejné jako ve výkazu vrstev; poslední je věnec. */
function volumeShares(m: Model, w: Wall, t: WallType): number[] | undefined {
  const { layers: all } = wallQuantities(m, w, 0);
  // Složky sady jsou vrstvy typu a věnec; výplň kolem pozednice mezi ně nepatří.
  const layers = all.filter((l) => l.part !== 'plateFill');
  const volume = layers.reduce((s, l) => s + l.volume, 0);
  if (volume <= 0) return undefined;
  const share = (v: number) => Math.round((v / volume) * 1e6) / 1e6;
  // Pás typu, na který zeď výškou nedosáhne, ve výkazu není: jeho vrstvy mají podíl 0.
  const rows = t.bands.flatMap((b, band) => {
    const own = layers.filter((l) => l.band === band && !l.part);
    return b.layers.map((_, i) => share(own[i]?.volume ?? 0));
  });
  return [...rows, ...layers.filter((l) => l.part === 'ring').map((l) => share(l.volume))];
}

/** Skladba instance: strana tloušťky = směr vrstev, referenční čára = odsazení začátku vrstev. */
function layerUsage(c: IfcContext, m: Model, w: Wall, t: TypeRefs): Raw {
  const type = m.wallTypes[w.typeId];
  if (type && (type.bands.length > 1 || w.ringBeam)) {
    const ring = wallQuantities(m, w, 0).layers.find((l) => l.part === 'ring');
    if (type.bands.length > 1 || ring)
      return constituents(c, m, type, t.mats, volumeShares(m, w, type), ring?.span.layer.materialId);
  }
  const depth = type ? referenceDepth(exportBand(type), w.referenceLine) : 0;
  const left = w.side === 'left';
  return c.w.add('IfcMaterialLayerSetUsage', [
    t.layerSet,
    en('AXIS2'),
    en(left ? 'POSITIVE' : 'NEGATIVE'),
    left ? -depth : depth,
    null,
  ]);
}

/** Zapíše jednu stěnu; vrací entitu IfcWall. */
export function writeWall(
  c: IfcContext,
  m: Model,
  w: Wall,
  storey: { placement: Raw; elevation: number },
  t: TypeRefs,
  openings: WrittenOpenings,
): Raw {
  const h = wallHeight(m, w);
  const { dx } = localFrame(w);
  const place = placement(
    c,
    storey.placement,
    { x: w.path.start.x, y: w.path.start.y, z: h.bottom - storey.elevation },
    dx,
  );
  const name = m.wallTypes[w.typeId]?.name ?? 'Stěna';
  const props = wallProperties(m, w);
  // Předstěna nese instalace; ostatní stěny podle funkce typu.
  const kind = isWallFront(w) ? { type: 'PLUMBINGWALL', userType: null } : predefined(props);
  const wall = c.w.add('IfcWall', [
    str(modelGlobalId(w.id)),
    null,
    str(name),
    null,
    str(kind.userType ?? name),
    place,
    shape(c, m, w),
    null,
    en(kind.type),
  ]);
  const usage = layerUsage(c, m, w, t);
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${w.id}/material`)),
    null,
    null,
    null,
    [wall],
    usage,
  ]);
  writeOccurrencePset(c, w.id, wall, name, props, w.status);
  writeOpenings(c, m, w, wall, place, localFrame(w).to, openings);
  return wall;
}
