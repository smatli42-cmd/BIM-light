// Výměry stěny pro výkazy (plán stěn Z8): délka osy, výška, plochy boku a objemy po vrstvách.
// Vše z geometrie po napojení (základ 4): objem vrstvy = plocha jejího obrysu v půdorysu × výška − otvory.
import { isExcluded } from '../group/excluded.ts';
import { clipRect, planePolygon, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { offsetPath, pathLength, type Vec2 } from '../geometry/index.ts';
import { overlapArea, wallLayerSlabCuts, type PlanCut } from '../junction/slab-wall.ts';
import { ringLevel } from '../ring-beam/level.ts';
import { simplePieces } from '../section/pieces.ts';
import { signedArea } from '../junction/half-plane.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import { openingAreaMm2 } from '../opening/outline.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry, type WallGeometry } from '../wall/geometry.ts';
import { wallGeometryBands, type WallBandGeometry } from '../wall/geometry-bands.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { Wall } from '../wall/types.ts';
import { layerLevels, wallHeight, type WallHeight } from '../wall-height/resolve.ts';
import { plateFillPrisms, wallBodyPrisms, wallLayerPrisms } from '../wall-roof/attach.ts';
import { plateFillLayers } from '../wall-roof/plate-fill.ts';
import { fillWithoutOpenings } from '../wall-roof/plate-openings.ts';
import { prismVolume, type Prism } from '../wall-roof/prisms.ts';
import { fracAt } from '../wall/taper.ts';
import { wallSection } from '../wall/queries.ts';
import { boxVolumeIn } from '../window/shading/quantity.ts';

export interface LayerQuantity {
  readonly span: LayerSpan;
  /** Výškový pás skladby (0 = nejnižší). */
  readonly band: number;
  /** Plocha vrstvy (m²) po odečtu otvorů podle pravidla. */
  readonly area: number;
  /** Objem vrstvy (m³) po odečtu všech otvorů a nik. */
  readonly volume: number;
  /** Díl mimo skladbu: výplň kolem pozednice, věnec. */
  readonly part?: 'plateFill' | 'ring';
  /** Věnec: délka (m) a skutečný průřez (mm), šířka = součet nosných vrstev. */
  readonly ring?: { readonly length: number; readonly width: number; readonly height: number };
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

/** Výřezy ve výškách, kde se nemění; dva stropy přes sebe se spojí, ať stěně neuberou totéž dvakrát. */
function cutLevels(cuts: readonly PlanCut[], h: Range): (Range & { readonly footprints: Rings })[] {
  const inner = cuts.flatMap((c) => [c.bottom, c.top]).filter((z) => z > h.bottom && z < h.top);
  const zs = [...new Set([h.bottom, ...inner, h.top])].sort((a, b) => a - b);
  return zs.slice(1).flatMap((top, i) => {
    const bottom = zs[i] as number;
    const on = cuts.filter((c) => c.bottom < top && c.top > bottom);
    if (!on.length || top <= bottom) return [];
    const rings = on.map((c) => c.footprint);
    const crossed = new Set(on.map((c) => c.by)).size > 1;
    return [{ bottom, top, footprints: crossed ? joined(rings).flatMap(simplePieces) : rings }];
  });
}
const joined = (rings: Rings): PlanePolygon[] =>
  rings.reduce<PlanePolygon[]>((all, r) => unionAll(all, planePolygon(r)), []);

/**
 * Objem vrstvy, který zabraly uložené stropy (junction/slab-wall.ts) – beton se nezapočítá dvakrát. Strop
 * uvnitř okna přes dvě podlaží se neodečítá: tam stěnu ubral už otvor. Pod šikmou střechou (štít) strop ubere
 * jen to, co ze stěny v jeho výšce je.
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
  const roofed = !!w.roofAttach || !!w.roofBase;
  const within = (from: Rings, ring: readonly Vec2[], z0: number, z1: number): number => {
    if (z1 <= z0) return 0;
    if (!roofed) return overlapArea(from, ring) * (z1 - z0);
    const part = inside(from, ring);
    const above = (z: number) => roofedVolume(m, w, part, z, wallHeight(m, w).flatTop) ?? 0;
    return part.length ? above(z0) - above(z1) : 0;
  };
  return cutLevels(cuts, h).reduce((s, { bottom, top, footprints }) => {
    const inOpenings = through.reduce((a, o) => {
      const lv = openingLevels(m, o, w);
      const [z0, z1] = [Math.max(bottom, lv.bottom), Math.min(top, lv.top)];
      if (z1 <= z0) return a;
      const hole = inside(polys, openingFootprint(m, o, w));
      return a + footprints.reduce((q, f) => q + within(hole, f, z0, z1), 0);
    }, 0);
    return s + footprints.reduce((q, f) => q + within(polys, f, bottom, top), 0) - inOpenings;
  }, 0);
}

/** Objem hranolů stěny pod střechou; null = stěna připojená není. */
function roofedVolume(m: Model, w: Wall, polys: Rings, bottom: number, flatTop: number): number | null {
  const prisms = wallLayerPrisms(m, w, polys, bottom, flatTop);
  return prisms ? prisms.reduce((s, p) => s + prismVolume(p), 0) : null;
}

/**
 * Plocha otvoru (mm²), která ze stěny pod střechou opravdu něco ubere, ve výškách `h`: jen to, co je pod její rovinou.
 * Otvor přes celou výšku sahá až pod střechu, výš než jeho zadaná výška (opening/geometry.ts). null = celý otvor leží
 * pod střechou, platí jeho zadaná plocha.
 */
function roofedHole(
  m: Model,
  w: Wall,
  o: Opening,
  outlines: Rings,
  h: Range & { flatTop: number },
  prismsOf: typeof wallLayerPrisms = wallLayerPrisms,
) {
  const lv = openingLevels(m, o, w);
  const roof = wallHeight(m, w).roofTop;
  if (!roof || lv.top <= roof.min) return null;
  const [z0, z1] = [Math.max(h.bottom, lv.bottom), Math.min(h.top, lv.top)];
  const polys = inside(outlines, openingFootprint(m, o, w));
  const plan = polys.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
  if (z1 <= z0 || plan <= 0) return 0;
  const above = (z: number) =>
    (prismsOf(m, w, polys, z, h.flatTop) ?? []).reduce((s, p) => s + prismVolume(p), 0);
  // Výplň tvaru: oblouk nebo šikmina ubere méně než obdélník.
  const shape = openingAreaMm2(m, o, z0 - lv.bottom, z1 - lv.bottom) / (o.width * (z1 - z0));
  return (Math.max(0, above(z0) - above(z1)) / plan) * o.width * shape;
}

/** Úsek stěny s jednou skladbou a jedněmi sousedy: model a stěna v jeho úrovni, geometrie, pás a výška. */
type Part = Pick<WallBandGeometry, 'model' | 'wall' | 'geometry' | 'band' | 'bottom' | 'top' | 'ring'>;

/** Otvory a výška stěny společné všem vrstvám. */
interface WallFacts {
  readonly h: WallHeight;
  readonly openings: readonly Opening[];
  readonly deducted: readonly Opening[];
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
  // Pod střechou končí každá vrstva jinde (zdivo pod pozednicí, izolace pod bedněním): z každé jen její část otvoru.
  const full = layerLevels(f.h, i, p.band);
  const own = { bottom: Math.max(full.bottom, p.bottom), top: p.top, flatTop: full.flatTop };
  const hole = (o: Opening) => roofedHole(m, w, o, l.polygons, own) ?? openingAreaMm2(m, o) * shareIn(p, o);
  const through = f.openings.filter((o) => o.kind === 'through');
  const holes = through.reduce((s, o) => s + hole(o) * thick(spanAt(o.offset + o.width / 2)), 0);
  const faces = { ref: p.geometry.section.faces.ref, opp: p.geometry.section.faces.opp };
  const niches = f.openings
    .filter((o) => o.kind === 'niche')
    .reduce((s, o) => s + openingAreaMm2(m, o) * shareIn(p, o) * nicheDepthIn(w, o, l.span, faces), 0);
  const r = { bottom: Math.max(full.bottom, p.bottom), top: Math.min(full.top, p.top) };
  const plan = l.polygons.reduce((s, q) => s + Math.abs(signedArea(q)), 0);
  // Otvor přes celou výšku úseku vrstvu přeruší (věnec končí u vikýře).
  const broken = through
    .filter((o) => {
      const lv = openingLevels(m, o, w);
      return lv.bottom <= r.bottom && lv.top >= r.top;
    })
    .flatMap((o) => inside(l.polygons, openingFootprint(m, o, w)))
    .reduce((s, q) => s + Math.abs(signedArea(q)), 0);
  // Pod střechou objem nad spodkem úseku minus objem nad jeho vrškem (nejvyšší úsek končí až střechou).
  const above = (z: number) => roofedVolume(m, w, l.polygons, z, full.flatTop);
  const roofed = above(r.bottom);
  const gross =
    roofed === null
      ? plan * Math.max(0, r.top - r.bottom)
      : roofed - (Number.isFinite(p.top) && r.top < f.h.top ? (above(r.top) ?? 0) : 0);
  const deduct = f.deducted.reduce((s, o) => s + hole(o), 0) * widthAt(w, mid);
  const slabs = slabVolume(p.model, p.wall, i, l.polygons, r, through, p.band, m);
  const boxes = through.reduce((s, o) => s + boxVolumeIn(p.model, p.wall, o, i, [r.bottom, r.top]), 0);
  return {
    plan,
    broken,
    thickness: t,
    area: Math.max(0, (t > 0 ? gross / t : 0) - deduct),
    volume: Math.max(0, gross - holes * widthAt(w, mid) - niches - slabs - boxes),
  };
}

/**
 * Vrstvy stěny; u typu s více výškovými pásy řádek pro každou vrstvu každého pásu (zdola nahoru). Úseky jsou
 * stejné jako ve 3D: nad korunou nižší napojené stěny jde stěna celou délkou, její kus nahoře se nesmí ztratit.
 */
function wallLayers(m: Model, w: Wall, f: WallFacts): LayerQuantity[] {
  const parts: readonly Part[] = wallGeometryBands(m, w);
  const bands = [...new Set(parts.map((p) => p.band))];
  return bands.flatMap((band) => {
    const own = parts.filter((p) => p.band === band);
    // Nosná vrstva v úseku věnce je věnec (ringRow), řádek vrstvy drží materiál typu.
    const spans = wallSection((own[0] as Part).model, (own[0] as Part).wall).layers;
    return (own[0]?.geometry.layers ?? []).map(({ span: cut }, i) => {
      const span = { ...cut, layer: spans[i]?.layer ?? cut.layer };
      const body = own.filter((p) => !p.ring || span.layer.function !== 'core');
      const sums = body.map((p) => layerIn(m, w, p, f, i));
      return {
        span,
        band,
        area: sums.reduce((s, x) => s + x.area, 0) / M2,
        volume: sums.reduce((s, x) => s + x.volume, 0) / M3,
      };
    });
  });
}

/** Věnec jako další vrstva: objem po odečtu otvorů a stropů, délka = nepřerušený půdorys / šířka (roh patří jedné zdi). */
function ringRow(m: Model, w: Wall, f: WallFacts): LayerQuantity[] {
  const level = ringLevel(m, w);
  const parts = wallGeometryBands(m, w)
    .filter((p) => p.ring)
    .map((p) =>
      p.geometry.layers.flatMap((l, i) =>
        l.span.layer.function === 'core' ? [{ span: l.span, band: p.band, ...layerIn(m, w, p, f, i) }] : [],
      ),
    );
  const rows = parts.flat();
  const first = rows[0];
  const volume = rows.reduce((s, r) => s + r.volume, 0) / M3;
  if (!first || !level || volume < 1e-9) return [];
  const area = rows.reduce((s, r) => s + r.area, 0) / M2;
  const sizes = parts.map((p) => {
    const width = p.reduce((s, r) => s + r.thickness, 0);
    return { width, length: p.reduce((s, r) => s + r.plan - r.broken, 0) / (width || 1) / 1000 };
  });
  const size = sizes.reduce((a, b) => (b.length > a.length ? b : a));
  const ring = { ...size, height: level.top - level.bottom };
  return [{ span: first.span, band: first.band, area, volume, part: 'ring', ring }];
}

/** Výplň kolem pozednice (wall-roof/plate-fill.ts) jako další vrstva; plocha = objem / tloušťka nosné vrstvy. */
function plateFill(m: Model, w: Wall): LayerQuantity[] {
  const h = wallHeight(m, w);
  const parts = wallGeometryBands(m, w).flatMap((b) =>
    plateFillLayers(b.model, b.wall, b.geometry, Math.max(h.bottom, b.bottom), h.flatTop).map((x) => {
      const over = Number.isFinite(b.top)
        ? fillWithoutOpenings(
            b.model,
            b.wall,
            plateFillPrisms(m, w, b.geometry.layers[x.layer]?.polygons ?? [], b.top, h.flatTop),
          )
        : [];
      const sum = (ps: readonly Prism[]) => ps.reduce((s, p) => s + prismVolume(p), 0);
      return { span: x.span, band: b.band, volume: (sum(x.prisms) - sum(over)) / M3 };
    }),
  );
  const first = parts[0];
  const volume = parts.reduce((s, p) => s + p.volume, 0);
  if (!first || volume < 1e-9) return [];
  const t = Math.abs(first.span.to - first.span.from) / 1000;
  return [{ span: first.span, band: first.band, area: volume / t, volume, part: 'plateFill' }];
}

/** Výměry stěny; `minOpeningArea` (m²) = otvory do této plochy se z ploch neodečítají. */
export function wallQuantities(m: Model, w: Wall, minOpeningArea: number): WallQuantities {
  const geom = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const wh = wallHeight(m, w);
  const h = wh.height;
  const openings = Object.values(m.openings).filter((o) => o.hostId === w.id);
  const through = openings.filter((o) => o.kind === 'through');
  const deducted = through.filter((o) => openingAreaMm2(m, o) / M2 > minOpeningArea);
  const whole = { bottom: -Infinity, top: Infinity, flatTop: wh.flatTop };
  // Plocha zdi je objem celého tělesa / tloušťka, otvor se proto měří ve stejném tělese.
  const holeMm2 = (o: Opening) =>
    roofedHole(m, w, o, geom.outlines, whole, wallBodyPrisms) ?? openingAreaMm2(m, o);
  const lengthMm = pathLength(geom.faces.axis);
  const deductMm2 = deducted.reduce((s, o) => s + holeMm2(o), 0) * widthAt(w, geom.section.faces.axis);
  const facts = { h: wh, openings, deducted };
  const layers = [...wallLayers(m, w, facts), ...ringRow(m, w, facts), ...plateFill(m, w)];
  const outlinePlan = geom.outlines.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
  // Stěna pod střechou (střechy S3): objem z hranolů pod rovinami střechy, plocha boku = objem / tloušťka.
  const body = wallBodyPrisms(m, w, geom.outlines, wh.bottom, wh.flatTop);
  const roofVolume = body && body.reduce((s, p) => s + prismVolume(p), 0);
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
