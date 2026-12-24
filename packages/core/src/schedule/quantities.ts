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
import type { Opening } from '../opening/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight, type WallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { prismVolume } from '../wall-roof/prisms.ts';
import { fracAt } from '../wall/taper.ts';
import { wallSection } from '../wall/queries.ts';

export interface LayerQuantity {
  readonly span: LayerSpan;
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

/** Výška vrstvy i s prodloužením nahoře a dole (stejně jako řez a 3D); typ s více pásy = výška stěny. */
function layerRange(h: WallHeight, i: number): Range {
  const l = h.bands.length === 1 ? h.bands[0]?.layers[i] : undefined;
  return l ?? h;
}

/** Části obrysů vrstvy uvnitř půdorysu otvoru. */
const inside = (polys: Rings, ring: readonly Vec2[]): Rings =>
  polys.flatMap((p) => clipRect(planePolygon(p), ring).map((x) => x.outer));

/**
 * Objem vrstvy, který zabraly uložené stropy (junction/slab-wall.ts) – beton se nezapočítá dvakrát. Strop
 * uvnitř okna přes dvě podlaží se neodečítá: tam stěnu ubral už otvor.
 */
function slabVolume(m: Model, w: Wall, layer: number, polys: Rings, h: Range, through: readonly Opening[]) {
  // Vyloučený strop (instance skupiny) ve výkazu není, stěnu proto neubere.
  const cuts = wallLayerSlabCuts(m, w.id, layer).filter((c) => !isExcluded(m, c.by));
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

/** Výměry stěny; `minOpeningArea` (m²) = otvory do této plochy se z ploch neodečítají. */
export function wallQuantities(m: Model, w: Wall, minOpeningArea: number): WallQuantities {
  const geom = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const wh = wallHeight(m, w);
  const h = wh.height;
  // Stěna pod střechou (střechy S3): objem z hranolů pod rovinami střechy, plocha boku = objem / tloušťka.
  const roofed = (polys: Rings, r: Range = wh) =>
    roofedVolume(m, w, polys, r.bottom, r.top - (wh.top - wh.flatTop));
  const openings = Object.values(m.openings).filter((o) => o.hostId === w.id);
  const through = openings.filter((o) => o.kind === 'through');
  const deducted = through.filter((o) => (o.width * o.height) / M2 > minOpeningArea);
  const shares = new Map(through.map((o) => [o.id, openingShare(m, w, o, wh, geom.outlines)]));
  const holeMm2 = (o: Opening) => o.width * o.height * (shares.get(o.id) ?? 1);
  const lengthMm = pathLength(geom.faces.axis);
  const faces = { ref: geom.section.faces.ref, opp: geom.section.faces.opp };
  const deductAt = (off: number) => deducted.reduce((s, o) => s + holeMm2(o), 0) * widthAt(w, off);
  const deductMm2 = deductAt(geom.section.faces.axis);
  // Lichoběžníková stěna: tloušťka vrstvy v místě otvoru, plocha líce z průměrné tloušťky (STAV-steny-tvar).
  const spanAt = (i: number, s: number) => wallSection(m, w, undefined, fracAt(w, s)).layers[i];
  const thick = (sp: { from: number; to: number } | undefined) => (sp ? Math.abs(sp.to - sp.from) : 0);
  const layers = geom.layers.map((l, i) => {
    const t = (thick(spanAt(i, 0)) + thick(spanAt(i, pathLength(w.path)))) / 2;
    const plan = l.polygons.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
    const mid = (l.span.from + l.span.to) / 2;
    const cut = through.reduce((s, o) => s + holeMm2(o) * thick(spanAt(i, o.offset + o.width / 2)), 0);
    const holes = cut * widthAt(w, mid);
    const niches = openings
      .filter((o) => o.kind === 'niche')
      .reduce((s, o) => s + o.width * o.height * nicheDepthIn(w, o, l.span, faces), 0);
    const lr = layerRange(wh, i);
    const gross = roofed(l.polygons, lr) ?? plan * (lr.top - lr.bottom);
    const faceMm2 = t > 0 ? gross / t : 0;
    return {
      span: l.span,
      area: Math.max(0, faceMm2 - deductAt(mid)) / M2,
      volume: Math.max(0, gross - holes - niches - slabVolume(m, w, i, l.polygons, lr, through)) / M3,
    };
  });
  const outlinePlan = geom.outlines.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
  const roofVolume = roofed(geom.outlines);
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
