// 3D tělesa stěn spočítaná z modelu (základ 4, nic se neukládá): každá vrstva skladby je samostatné těleso
// s barvou svého materiálu, vytažené od spodku do vršku stěny (výška vázaná na podlaží, odsazení, přesahy
// vrstev) a s vyříznutými otvory a nikami. Půdorys vrstvy po napojení dává jádro (wallGeometry), tady se jen
// přidá výška.
import type { Id } from '../ids/global-id.ts';
import { wallLayerSlabCuts } from '../junction/slab-wall.ts';
import { materialOpacity } from '../material/opacity.ts';
import type { Model } from '../model/types.ts';
import { openingCuts3d } from '../opening/cutters.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingsOf } from '../opening/geometry.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import type { WallFiller } from '../window/cut-3d.ts';
import { GLASS_OPACITY } from '../window/prisms.ts';
import { sliceLayer, type Cutter, type Slab } from './slice.ts';
import { roofClippedLayer } from './wall-roof-solids.ts';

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
  /** Skryje hrany prvku v bodech, kde vrací true (kouty otvoru s obloukem vyplněné výplní). */
  readonly edgeMask?: (q: readonly [number, number, number]) => boolean;
}

/** Výřezy otvorů stěny, výplně koutů a místa bez hran (okna s obloukem). */
export function cutsOf(model: Model, wall: Wall) {
  const cuts = openingsOf(model, wall.id).map((o) => openingCuts3d(model, o, wall));
  const masks = cuts.flatMap((c) => (c.edgeMask ? [c.edgeMask] : []));
  const edgeMask = masks.length
    ? (q: readonly [number, number, number]) => masks.some((m) => m(q))
    : undefined;
  return { cutters: cuts.flatMap((c) => c.cutters), fillers: cuts.flatMap((c) => c.fillers), edgeMask };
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
    const materialId = layer.span.layer.materialId ?? null;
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

/**
 * Výška každé vrstvy: u typu s jedním výškovým pásem s přesahy vrstev nahoru a dolů, jinak celá výška
 * stěny (vrstvy podle pásů ve 3D zatím ne – viz docs/STAV-3d.md).
 */
function layerLevels(model: Model, wall: Wall, count: number): { bottom: number; top: number }[] {
  const h = wallHeight(model, wall);
  const band = h.bands.length === 1 ? h.bands[0] : undefined;
  return Array.from({ length: count }, (_, i) => {
    const l = band?.layers[i];
    return l ? { bottom: l.bottom, top: l.top } : { bottom: h.bottom, top: h.top };
  });
}

interface Band {
  readonly bottom: number;
  readonly top: number;
  readonly geometry: WallGeometry;
}

/** Tělesa vrstev stěny v jednom výškovém pásu napojení (wallGeometryBands v jádře). */
function bandSolids(model: Model, wall: Wall, b: Band, cutters: readonly Cutter[]): Solid[] {
  const g = b.geometry;
  const lv = layerLevels(model, wall, g.layers.length);
  const h = wallHeight(model, wall);
  return g.layers.flatMap((layer, i) => {
    const l = lv[i] as { bottom: number; top: number };
    const [bottom, top] = [Math.max(l.bottom, b.bottom), Math.min(l.top, b.top)];
    // Uložení stropu (jádro, junction/slab-wall.ts): deska vyřízne jádro a vrstvy na své straně.
    const slabCuts = wallLayerSlabCuts(model, wall.id, i);
    const sliced = sliceLayer(layer.polygons, bottom, top, [...cutters, ...slabCuts]);
    // Stěna pod střechou (střechy S3): šikmý vršek po rovinách střechy.
    const roofed = roofClippedLayer(model, wall, sliced, l.top - (h.top - h.flatTop));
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
}

/**
 * Tělesa jedné stěny (po vrstvách); model má obsahovat jen zobrazené stěny a otvory. Napojení platí jen ve
 * výšce obou stěn (hlášení uživatele 2026-11-29): nad korunou nižší stěny jde vyšší celou tloušťkou.
 */
export function wallSolids(model: Model, wall: Wall): Solid[] {
  // Rovina řezu pod vším: otvory půdorys nepřeruší, vyřízne je až sliceLayer po výšce.
  const { cutters, fillers, edgeMask } = cutsOf(model, wall);
  const bands = wallGeometryBands(model, wall);
  const first = bands[0]?.geometry;
  return [
    ...bands.flatMap((b) => bandSolids(model, wall, b, cutters)),
    ...(first ? fillerSolids(model, wall, first, fillers, edgeMask) : []),
  ];
}
