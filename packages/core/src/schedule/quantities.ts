// Výměry stěny pro výkazy (plán stěn Z8): délka osy, výška, plochy boku a objemy po vrstvách.
// Vše z geometrie po napojení (základ 4): objem vrstvy = plocha jejího obrysu v půdorysu × výška − otvory.
import { pathLength, type Vec2 } from '../geometry/index.ts';
import { overlapArea, wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { signedArea } from '../junction/half-plane.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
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

/** Hloubka, kterou nika zasahuje do vrstvy (mm): průnik intervalu niky s intervalem vrstvy. */
function nicheDepthIn(o: Opening, span: LayerSpan, faces: { ref: number; opp: number }): number {
  const start = o.side === 'ref' ? faces.ref : faces.opp;
  const other = o.side === 'ref' ? faces.opp : faces.ref;
  const end = start + Math.sign(other - start) * o.depth;
  const [a, b] = [Math.min(start, end), Math.max(start, end)];
  const [c, d] = [Math.min(span.from, span.to), Math.max(span.from, span.to)];
  return Math.max(0, Math.min(b, d) - Math.max(a, c));
}

/** Objem vrstvy, který zabraly uložené stropy (junction/slab-wall.ts) – beton se nezapočítá dvakrát. */
function slabVolume(m: Model, w: Wall, layer: number, polys: readonly (readonly Vec2[])[]): number {
  const h = wallHeight(m, w);
  return wallLayerSlabCuts(m, w.id, layer).reduce((s, c) => {
    const dz = Math.min(c.top, h.top) - Math.max(c.bottom, h.bottom);
    return dz > 0 ? s + overlapArea(polys, c.footprint) * dz : s;
  }, 0);
}

/** Výměry stěny; `minOpeningArea` (m²) = otvory do této plochy se z ploch neodečítají. */
export function wallQuantities(m: Model, w: Wall, minOpeningArea: number): WallQuantities {
  const geom = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const wh = wallHeight(m, w);
  const h = wh.height;
  // Stěna pod střechou (střechy S3): objem z hranolů pod rovinami střechy, plocha boku = objem / tloušťka.
  const roofed = (polys: readonly (readonly Vec2[])[]) => {
    const prisms = wallLayerPrisms(m, w, polys, wh.bottom, wh.flatTop);
    return prisms ? prisms.reduce((s, p) => s + prismVolume(p), 0) : null;
  };
  const openings = Object.values(m.openings).filter((o) => o.hostId === w.id);
  const through = openings.filter((o) => o.kind === 'through');
  const deducted = through.filter((o) => (o.width * o.height) / M2 > minOpeningArea);
  const deductMm2 = deducted.reduce((s, o) => s + o.width * o.height, 0);
  const lengthMm = pathLength(geom.faces.axis);
  const faces = { ref: geom.section.faces.ref, opp: geom.section.faces.opp };
  // Lichoběžníková stěna: tloušťka vrstvy v místě otvoru, plocha líce z průměrné tloušťky (STAV-steny-tvar).
  const spanAt = (i: number, s: number) => wallSection(m, w, undefined, fracAt(w, s)).layers[i];
  const thick = (sp: { from: number; to: number } | undefined) => (sp ? Math.abs(sp.to - sp.from) : 0);
  const layers = geom.layers.map((l, i) => {
    const t = (thick(spanAt(i, 0)) + thick(spanAt(i, pathLength(w.path)))) / 2;
    const plan = l.polygons.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
    const holes = through.reduce(
      (s, o) => s + o.width * o.height * thick(spanAt(i, o.offset + o.width / 2)),
      0,
    );
    const niches = openings
      .filter((o) => o.kind === 'niche')
      .reduce((s, o) => s + o.width * o.height * nicheDepthIn(o, l.span, faces), 0);
    const gross = roofed(l.polygons) ?? plan * h;
    const faceMm2 = t > 0 ? gross / t : 0;
    return {
      span: l.span,
      area: Math.max(0, faceMm2 - deductMm2) / M2,
      volume: Math.max(0, gross - holes - niches - slabVolume(m, w, i, l.polygons)) / M3,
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
