// 3D tělesa stěn spočítaná z modelu (základ 4, nic se neukládá): každá vrstva skladby je samostatné těleso
// s barvou svého materiálu, vytažené od spodku do vršku stěny (výška vázaná na podlaží, odsazení, přesahy
// vrstev) a s vyříznutými otvory a nikami. Půdorys vrstvy po napojení dává jádro (wallGeometry), tady se jen
// přidá výška.
import type { Id } from '../ids/global-id.ts';
import { wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { materialOpacity } from '../material/opacity.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingsOf } from '../opening/geometry.ts';
import { openingCuts3d } from '../reveal/solid.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import { wallGeometryBands, type WallBandGeometry } from '../wall/geometry-bands.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { WallFiller } from '../window/cut-3d.ts';
import { GLASS_OPACITY } from '../window/prisms.ts';
import type { CutPlane3d } from '../view-3d/types.ts';
import { cutMeshSolid } from './clip-mesh.ts';
import { sliceLayer, type Cutter, type Slab } from './slice.ts';
import { plateFillLayers } from '../wall-roof/plate-fill.ts';
import { prismsBody, roofClippedLayer } from './wall-roof-solids.ts';

/** Půdorys otvoru je v jádře (společný s řezem). */
export { openingFootprint };

const FALLBACK_COLOR = '#c8c8c8';
/** Krytí materiálu je v jádře (společné s exportem IFC). */
export { GLASS_OPACITY, materialOpacity };

export interface Solid {
  /** Prvek, ke kterému těleso patří (výběr ve 3D = výběr prvku). */
  readonly elementId: Id;
  readonly materialId: Id | null;
  readonly color: string;
  /** Krytí 0–1 (1 = plné); průhledný materiál (sklo) 0,35, pravidlo grafiky může přepsat. */
  readonly opacity: number;
  readonly slabs: readonly Slab[];
  /** Obecné těleso (střecha): trojúhelníky [x, y, z, …] v mm; `slabs` je pak prázdné. */
  readonly mesh?: readonly number[];
  /** Hrany obecného tělesa jako úsečky [x, y, z, x, y, z, …] v mm. */
  readonly edges?: readonly number[];
  /** Oblé těleso ze sítě: kreslí se i jeho silueta podle směru pohledu (silhouette-lines.ts). */
  readonly round?: true;
  /** Zaoblené hrany [úsečka 6 čísel, normály obou ploch 6 čísel, …] – kreslí se mimo obrys podle pohledu. */
  readonly rounded?: readonly number[];
  /** Body sítě schované uvnitř jiného dílu [x, y, z, …] v mm – silueta mezi nimi se nekreslí. */
  readonly buried?: readonly number[];
  /** Obrázek na ploše (atyp A6): data URL a souřadnice 0–1 [u, v, …] ke každému bodu `mesh`. */
  readonly image?: { readonly data: string; readonly uv: readonly number[] };
  /** Plochá grafika na desce: vždy vyhraje nad deskou pod sebou a nemá hrany ani stín. */
  readonly decal?: true;
  /** Skryje hrany prvku v bodech, kde vrací true (kouty otvoru s obloukem vyplněné výplní). */
  readonly edgeMask?: (q: readonly [number, number, number]) => boolean;
}

/** Výřezy otvorů stěny po vrstvách skladby, výplně koutů a místa bez hran (okna s obloukem). */
export function cutsOf(model: Model, wall: Wall) {
  const cuts = openingsOf(model, wall.id).map((o) => openingCuts3d(model, o, wall));
  const masks = cuts.flatMap((c) => (c.edgeMask ? [c.edgeMask] : []));
  const edgeMask = masks.length
    ? (q: readonly [number, number, number]) => masks.some((m) => m(q))
    : undefined;
  const layers = wallSection(model, wall).layers.map((_, i) => cuts.flatMap((c) => c.cutters(i)));
  return { cutters: layers, fillers: cuts.flatMap((c) => c.fillers), edgeMask };
}

/** Kouty otvoru s obloukem / kruhem vrácené z materiálu vrstvy (hladký líc, window/cut-3d.ts v jádře). */
function fillerSolids(
  model: Model,
  wall: Wall,
  g: WallGeometry,
  fillers: readonly WallFiller[],
  edgeMask?: Solid['edgeMask'],
): Solid[] {
  return fillers.flatMap((f, i) => {
    const layer = g.layers[f.layer];
    if (!layer) return [];
    const materialId = f.materialId ?? layer.span.layer.materialId ?? null;
    const mat = materialId ? model.materials[materialId] : undefined;
    return [
      {
        elementId: wall.id,
        materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs: [],
        mesh: f.mesh,
        edges: f.edges,
        ...(i === 0 && edgeMask ? { edgeMask } : {}),
      },
    ];
  });
}

/** Tělesa vrstev stěny v jednom výškovém pásu napojení (wallGeometryBands v jádře). */
function bandSolids(
  model: Model,
  wall: Wall,
  b: WallBandGeometry,
  cutters: readonly (readonly Cutter[])[],
): Solid[] {
  const g = b.geometry;
  const h = wallHeight(model, wall);
  const layers = g.layers.flatMap((layer, i) => {
    const l = layerLevels(h, i, b.band);
    const [bottom, top] = [Math.max(l.bottom, b.bottom), Math.min(l.top, b.top)];
    // Uložení stropu (jádro, junction/slab-wall.ts): deska vyřízne jádro a vrstvy na své straně.
    const slabCuts = wallLayerSlabCuts(model, wall.id, i, b.band);
    const sliced = sliceLayer(layer.polygons, bottom, top, [...(cutters[i] ?? []), ...slabCuts]);
    // Stěna pod střechou (střechy S3): šikmý vršek po rovinách střechy.
    const roofed = roofClippedLayer(model, wall, sliced, l.flatTop);
    const slabs = roofed?.slabs ?? sliced;
    if (!slabs.length && !roofed?.mesh.length) return [];
    const materialId = layer.span.layer.materialId ?? null;
    const mat = materialId ? model.materials[materialId] : undefined;
    const base = {
      elementId: wall.id,
      materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
    };
    // Obecné těleso (šikmý vršek) je zvlášť – ořez a překryvy berou buď pásy, nebo trojúhelníky.
    const sloped = roofed?.mesh.length
      ? [{ ...base, slabs: [], mesh: roofed.mesh, edges: roofed.edges, edgeMask: roofed.edgeMask }]
      : [];
    return [...(slabs.length ? [{ ...base, slabs }] : []), ...sloped];
  });
  const from = Math.max(h.bottom, b.bottom);
  const fill = plateFillLayers(model, wall, g, from, h.flatTop).flatMap(({ span, prisms }): Solid[] => {
    const shape = prismsBody(prisms, Math.min(h.top, b.top));
    const mat = model.materials[span.layer.materialId];
    const look = { color: mat?.color ?? FALLBACK_COLOR, opacity: materialOpacity(mat), slabs: [] };
    return shape ? [{ elementId: wall.id, materialId: span.layer.materialId, ...look, ...shape }] : [];
  });
  return [...layers, ...fill];
}

/** Výřezy a výplně každého výškového pásu skladby z jeho vrstev (stěna s jedním pásem má jednu sadu). */
export function bandCutsOf(
  bands: readonly WallBandGeometry[],
): ReadonlyMap<number, ReturnType<typeof cutsOf>> {
  const cuts = new Map<number, ReturnType<typeof cutsOf>>();
  for (const b of bands) if (!cuts.has(b.band)) cuts.set(b.band, cutsOf(b.model, b.wall));
  return cuts;
}

/** Výplně koutů oříznuté na výšku pásu. */
function between(solids: readonly Solid[], bottom: number, top: number): Solid[] {
  const level = (z: number, up: 1 | -1): CutPlane3d[] =>
    Number.isFinite(z) ? [{ origin: { x: 0, y: 0, z }, normal: { x: 0, y: 0, z: up } }] : [];
  const planes = [...level(bottom, 1), ...level(top, -1)];
  return solids.flatMap((s) => cutMeshSolid(s, planes) ?? []);
}

/**
 * Tělesa jedné stěny (po vrstvách); model má obsahovat jen zobrazené stěny a otvory. Napojení platí jen ve
 * výšce obou stěn (hlášení uživatele 2026-11-29): nad korunou nižší stěny jde vyšší celou tloušťkou.
 */
export function wallSolids(model: Model, wall: Wall): Solid[] {
  // Rovina řezu pod vším: otvory půdorys nepřeruší, vyřízne je až sliceLayer po výšce.
  const bands = wallGeometryBands(model, wall);
  const cuts = bandCutsOf(bands);
  return [
    ...bands.flatMap((b) => bandSolids(model, wall, b, cuts.get(b.band)?.cutters ?? [])),
    ...[...cuts].flatMap(([band, { fillers, edgeMask }]) => {
      const own = bands.filter((b) => b.band === band);
      const [first, last] = [own[0], own.at(-1)];
      if (!first || !last) return [];
      const solids = fillerSolids(model, wall, first.geometry, fillers, edgeMask);
      return cuts.size > 1 ? between(solids, first.bottom, last.top) : solids;
    }),
  ];
}
