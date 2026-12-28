// Výměry stěny pro výkazy (plán stěn Z8): délka osy, výška, plochy boku a objemy po vrstvách.
// Vše z geometrie po napojení (základ 4): objem vrstvy = plocha jejího obrysu v půdorysu × výška − otvory.
import { isExcluded } from '../group/excluded.ts';
import { clipRect, planePolygon } from '../covering/polygon.ts';
import { offsetPath, pathLength, type Vec2 } from '../geometry/index.ts';
import { overlapArea, wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { signedArea } from '../junction/half-plane.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import { openingAreaMm2 } from '../opening/outline.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry, type WallGeometry } from '../wall/geometry.ts';
import { hasBandParts, wallGeometryBands, type WallBandGeometry } from '../wall/geometry-bands.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { Wall } from '../wall/types.ts';
import { layerLevels, wallHeight, type WallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismVolume } from '../wall-roof/prisms.ts';
import { fracAt } from '../wall/taper.ts';
import { wallSection } from '../wall/queries.ts';

export interface LayerQuantity {
  readonly span: LayerSpan;
  /** Výškový pás skladby (0 = nejnižší). */
  readonly band: number;
  /** Plocha vrstvy (m²) po odečtu otvorů podle pravidla. */
  readonly area: number;
  /** Objem vrstvy (m³) po odečtu všech otvorů a nik. */
  readonly volume: number;
}

export interface WallQuantities {
  /** Délka osy po napojení (m). */
  readonly length: number;
  /** Výška (m). */
  readonly height: number;
  /** Plocha boku = délka osy × výška (m²). */
  readonly grossArea: number;
  /** Odečtené otvory (m²) – jen průchozí nad mezí. */
  readonly openingArea: number;
  readonly netArea: number;
  readonly volume: number;
  readonly openings: number;
  readonly layers: readonly LayerQuantity[];
}

const M2 = 1e6;
const M3 = 1e9;

/**
 * Šířka otvoru se měří po referenční čáře; u oblouku je ve vzdálenosti `off` od ní širší nebo užší (výseč).
 * Vrací poměr délek (přímá stěna = 1).
 */
const widthAt = (w: Wall, off: number): number =>
  w.path.kind === 'arc' ? pathLength(offsetPath(w.path, off)) / (pathLength(w.path) || 1) : 1;

/** Plocha niky ve vrstvě v půdorysu na 1 mm šířky (mm): průnik intervalu niky s intervalem vrstvy. */
function nicheDepthIn(w: Wall, o: Opening, span: LayerSpan, faces: { ref: number; opp: number }): number {
  const start = o.side === 'ref' ? faces.ref : faces.opp;
  const other = o.side === 'ref' ? faces.opp : faces.ref;
  const end = start + Math.sign(other - start) * o.depth;
  const [a, b] = [Math.min(start, end), Math.max(start, end)];
  const [c, d] = [Math.min(span.from, span.to), Math.max(span.from, span.to)];
  const [from, to] = [Math.max(a, c), Math.min(b, d)];
  return to > from ? (to - from) * widthAt(w, (from + to) / 2) : 0;
}

type Rings = readonly (readonly Vec2[])[];
interface Range {
  readonly bottom: number;
  readonly top: number;
}

/** Části obrysů vrstvy uvnitř půdorysu otvoru. */
const inside = (polys: Rings, ring: readonly Vec2[]): Rings =>
  polys.flatMap((p) => clipRect(planePolygon(p), ring).map((x) => x.outer));

/**
 * Objem vrstvy, který zabraly uložené stropy (junction/slab-wall.ts) – beton se nezapočítá dvakrát. Strop
 * uvnitř okna přes dvě podlaží se neodečítá: tam stěnu ubral už otvor.
 */
function slabVolume(
  m: Model,
  w: Wall,
  layer: number,
  polys: Rings,
  h: Range,
  through: readonly Opening[],
  band: number,
  /** Model bez zvolené úrovně: výřezy stropů jsou spočítané v něm. */
  whole: Model,
) {
  // Vyloučený strop (instance skupiny) ve výkazu není, stěnu proto neubere.
  const cuts = wallLayerSlabCuts(whole, w.id, layer, band).filter((c) => !isExcluded(m, c.by));
  return cuts.reduce((s, c) => {
    const [z0, z1] = [Math.max(c.bottom, h.bottom), Math.min(c.top, h.top)];
    if (z1 <= z0) return s;
    const inOpenings = through.reduce((a, o) => {
      const lv = openingLevels(m, o, w);
      const dz = Math.min(z1, lv.top) - Math.max(z0, lv.bottom);
      return dz > 0 ? a + overlapArea(inside(polys, openingFootprint(m, o, w)), c.footprint) * dz : a;
    }, 0);
    return s + overlapArea(polys, c.footprint) * (z1 - z0) - inOpenings;
  }, 0);
}

/** Objem hranolů stěny pod střechou; null = stěna připojená není. */
function roofedVolume(m: Model, w: Wall, polys: Rings, bottom: number, flatTop: number): number | null {
  const prisms = wallLayerPrisms(m, w, polys, bottom, flatTop);
  return prisms ? prisms.reduce((s, p) => s + prismVolume(p), 0) : null;
}

/** Jaká část otvoru (0–1) leží ve stěně: pod střechou jen to, co je pod její rovinou. */
function openingShare(m: Model, w: Wall, o: Opening, h: WallHeight, outlines: Rings): number {
  const lv = openingLevels(m, o, w);
  if (!h.roofTop || lv.top <= h.roofTop.min) return 1;
  const polys = inside(outlines, openingFootprint(m, o, w));
  const full = polys.reduce((s, p) => s + Math.abs(signedArea(p)), 0) * o.height;
  const above = (z: number) => roofedVolume(m, w, polys, z, h.flatTop) ?? 0;
  return full > 0 ? Math.min(1, Math.max(0, (above(lv.bottom) - above(lv.top)) / full)) : 0;
}

/** Úsek stěny s jednou skladbou a jedněmi sousedy: model a stěna v jeho úrovni, geometrie, pás a výška. */
type Part = Pick<WallBandGeometry, 'model' | 'wall' | 'geometry' | 'band' | 'bottom' | 'top'>;

/** Otvory a výška stěny společné všem vrstvám. */
interface WallFacts {
  readonly h: WallHeight;
  readonly openings: readonly Opening[];
  readonly deducted: readonly Opening[];
  /** Plocha otvoru ve stěně (mm²; pod střechou jen část pod její rovinou). */
  readonly holeMm2: (o: Opening) => number;
}

/** Část plochy otvoru (0–1), která leží v úseku stěny. */
function shareIn(p: Part, o: Opening): number {
  if (p.bottom === -Infinity && p.top === Infinity) return 1;
  const lv = openingLevels(p.model, o, p.wall);
  const full = openingAreaMm2(p.model, o);
  return full > 0 ? openingAreaMm2(p.model, o, p.bottom - lv.bottom, p.top - lv.bottom) / full : 0;
}

/** Plocha (mm²) a objem (mm³) vrstvy `i` v jednom úseku stěny po odečtu otvorů, nik a stropů. */
function layerIn(m: Model, w: Wall, p: Part, f: WallFacts, i: number) {
  const l = p.geometry.layers[i] as WallGeometry['layers'][number];
  // Lichoběžníková stěna: tloušťka vrstvy v místě otvoru, plocha líce z průměrné tloušťky (STAV-steny-tvar).
  const spanAt = (s: number) => wallSection(p.model, p.wall, undefined, fracAt(w, s)).layers[i];
  const thick = (sp: { from: number; to: number } | undefined) => (sp ? Math.abs(sp.to - sp.from) : 0);
  const t = (thick(spanAt(0)) + thick(spanAt(pathLength(w.path)))) / 2;
  const mid = (l.span.from + l.span.to) / 2;
  const hole = (o: Opening) => f.holeMm2(o) * shareIn(p, o);
  const through = f.openings.filter((o) => o.kind === 'through');
  const holes = through.reduce((s, o) => s + hole(o) * thick(spanAt(o.offset + o.width / 2)), 0);
  const faces = { ref: p.geometry.section.faces.ref, opp: p.geometry.section.faces.opp };
  const niches = f.openings
    .filter((o) => o.kind === 'niche')
    .reduce((s, o) => s + openingAreaMm2(m, o) * shareIn(p, o) * nicheDepthIn(w, o, l.span, faces), 0);
  const full = layerLevels(f.h, i, p.band);
  const r = { bottom: Math.max(full.bottom, p.bottom), top: Math.min(full.top, p.top) };
  const plan = l.polygons.reduce((s, q) => s + Math.abs(signedArea(q)), 0);
  // Pod střechou objem nad spodkem úseku minus objem nad jeho vrškem (nejvyšší úsek končí až střechou).
  const above = (z: number) => roofedVolume(m, w, l.polygons, z, full.flatTop);
  const roofed = above(r.bottom);
  const gross =
    roofed === null
      ? plan * Math.max(0, r.top - r.bottom)
      : roofed - (Number.isFinite(p.top) && r.top < f.h.top ? (above(r.top) ?? 0) : 0);
  const deduct = f.deducted.reduce((s, o) => s + hole(o), 0) * widthAt(w, mid);
  const slabs = slabVolume(p.model, p.wall, i, l.polygons, r, through, p.band, m);
  return {
    area: Math.max(0, (t > 0 ? gross / t : 0) - deduct),
    volume: Math.max(0, gross - holes * widthAt(w, mid) - niches - slabs),
  };
}

/** Vrstvy stěny; u typu s více výškovými pásy řádek pro každou vrstvu každého pásu (zdola nahoru). */
function wallLayers(m: Model, w: Wall, f: WallFacts, geometry: WallGeometry): LayerQuantity[] {
  const whole: Part = { model: m, wall: w, geometry, band: 0, bottom: -Infinity, top: Infinity };
  const parts: readonly Part[] = hasBandParts(m, w) ? wallGeometryBands(m, w) : [whole];
  const bands = [...new Set(parts.map((p) => p.band))];
  return bands.flatMap((band) => {
    const own = parts.filter((p) => p.band === band);
    return (own[0]?.geometry.layers ?? []).map(({ span }, i) => {
      const sums = own.map((p) => layerIn(m, w, p, f, i));
      return {
        span,
        band,
        area: sums.reduce((s, x) => s + x.area, 0) / M2,
        volume: sums.reduce((s, x) => s + x.volume, 0) / M3,
      };
    });
  });
}

/** Výměry stěny; `minOpeningArea` (m²) = otvory do této plochy se z ploch neodečítají. */
export function wallQuantities(m: Model, w: Wall, minOpeningArea: number): WallQuantities {
  const geom = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const wh = wallHeight(m, w);
  const h = wh.height;
  const openings = Object.values(m.openings).filter((o) => o.hostId === w.id);
  const through = openings.filter((o) => o.kind === 'through');
  const deducted = through.filter((o) => openingAreaMm2(m, o) / M2 > minOpeningArea);
  const shares = new Map(through.map((o) => [o.id, openingShare(m, w, o, wh, geom.outlines)]));
  const holeMm2 = (o: Opening) => openingAreaMm2(m, o) * (shares.get(o.id) ?? 1);
  const lengthMm = pathLength(geom.faces.axis);
  const deductMm2 = deducted.reduce((s, o) => s + holeMm2(o), 0) * widthAt(w, geom.section.faces.axis);
  const layers = wallLayers(m, w, { h: wh, openings, deducted, holeMm2 }, geom);
  const outlinePlan = geom.outlines.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
  // Stěna pod střechou (střechy S3): objem z hranolů pod rovinami střechy, plocha boku = objem / tloušťka.
  const roofVolume = roofedVolume(m, w, geom.outlines, wh.bottom, wh.flatTop);
  const meanH = roofVolume !== null && outlinePlan > 0 ? roofVolume / outlinePlan : h;
  const grossArea = (lengthMm * meanH) / M2;
  return {
    length: lengthMm / 1000,
    height: h / 1000,
    grossArea,
    openingArea: deductMm2 / M2,
    netArea: Math.max(0, grossArea - deductMm2 / M2),
    volume: layers.reduce((s, l) => s + l.volume, 0),
    openings: openings.length,
    layers,
  };
}
