// Dutý bedněný okap (docs/navrh-podkrovi-detaily.md 3): svislé čelo z prken, vodorovný podhled od čela k líci fasády,
// mezi nimi dutina bez krokví. Zadává se výška čela, spodek podhledu se dopočítá od horní hrany čela (pod krytinou).
// Nastavení nese typ střechy (podbití okapu `hollow`), nebo jen jedna střecha (`hollowEave`, okap vikýře) – ta má
// navíc čelo a podhled ve sklonu i na bocích.
import type { Id } from '../ids/index.ts';
import { basicMaterial } from '../material/named.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry, type RoofGeometry } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { DEFAULT_HOLLOW_HEIGHT, type Roof, type Soffit } from '../roof/types.ts';
import { overhangOffset } from './edges.ts';
import { soffitEnd, wallFacesAtEaves } from './wall-face.ts';

export interface HollowEave {
  /** Výška čela (mm) a tloušťka prken čela i podhledu. */
  readonly height: number;
  readonly thickness: number;
  readonly materialId: Id;
  /** Čelo a podhled ve sklonu i na štítových hranách (boky vikýře). */
  readonly sides: boolean;
}

/** Dutý okap střechy, nebo null. */
export function hollowEave(model: Model, roof: Roof): HollowEave | null {
  const e = model.roofTypes[roof.typeId]?.overhang?.eave ?? null;
  const own = roof.hollowEave;
  if (!own)
    return e?.placement === 'hollow'
      ? {
          height: e.height ?? DEFAULT_HOLLOW_HEIGHT,
          thickness: e.thickness,
          materialId: e.materialId,
          sides: false,
        }
      : null;
  const wood = basicMaterial(model, 'Dřevo', 'wood') ?? Object.keys(model.materials)[0] ?? '';
  return {
    height: own.height,
    thickness: own.thickness,
    materialId: own.materialId ?? e?.materialId ?? wood,
    sides: true,
  };
}

/** Podbití okapu a štítu, které opravdu platí: u dutého okapu vikýře mají boky podhled ze stejných prken. */
export function roofSoffitSettings(
  model: Model,
  roof: Roof,
): { readonly eave: Soffit | null; readonly gable: Soffit | null } {
  const o = model.roofTypes[roof.typeId]?.overhang;
  const h = hollowEave(model, roof);
  if (!h) return { eave: o?.eave ?? null, gable: o?.gable ?? null };
  const board = { materialId: h.materialId, thickness: h.thickness };
  return {
    eave: { ...board, placement: 'hollow', height: h.height },
    gable: h.sides ? { ...board, placement: 'parallel' } : (o?.gable ?? null),
  };
}

export interface HollowLevels {
  /** Horní a spodní hrana čela (absolutně, mm); spodní hrana = spodek podhledu. */
  readonly top: number;
  readonly bottom: number;
  /** Nejmenší výška čela: podhled výš by narazil do skladby střechy nad zdí. */
  readonly min: number;
  /** Horní hrana čela nad referenční rovinou, svisle (bez poklesu na tloušťku čela). */
  readonly rise: number;
  /** Líc fasády před referenční čárou okapu (mm, + ven) – tam podhled končí. */
  readonly face: number;
}

/** Vrstva, pod kterou čelo končí: krytina (poslední vrstva nad nosnou), jinak vršek skladby. */
function boardTop(model: Model, roof: Roof): { low: number; core: number; top: number } {
  const layers = roofLayers(model, roof);
  const D = roofLayerOffsets(layers);
  const core = layers.map((l) => l.function).lastIndexOf('core');
  return {
    low: D[0] ?? 0,
    core: D[core + 1] ?? 0,
    top: D[Math.max(core + 1, layers.length - 1)] ?? D.at(-1) ?? 0,
  };
}

/** Výšky dutého okapu u okapové hrany `edge`; null = rovina chybí. Nižší čelo, než jde, se zvětší na nejmenší. */
export function hollowLevels(
  model: Model,
  roof: Roof,
  h: Pick<HollowEave, 'height' | 'thickness'>,
  edge: number,
  geo: RoofGeometry = roofGeometry(model, roof),
): HollowLevels | null {
  const p = geo.planes.find((q) => q.edge === edge);
  const e = geo.edges[edge];
  if (!p || !e) return null;
  const sec = 1 / p.normal.z;
  const { low, core, top: cover } = boardTop(model, roof);
  const face = soffitEnd(wallFacesAtEaves(model, roof), edge, overhangOffset(model, roof));
  const top = p.eaveZ + cover * sec - h.thickness * e.tan;
  // Podhled leží pod skladbou nad zdí a na okraji pod vrstvami nad krokvemi (strmá střecha).
  const wall = geo.refZ + e.lift - face * e.tan + low * sec;
  const min = top - Math.min(wall, p.eaveZ + core * sec - h.thickness);
  // Zadání po celých milimetrech: nejmenší výška smí být o zaokrouhlení nižší.
  const height = h.height >= min - 0.5 ? h.height : min;
  return { top, bottom: top - height, min, rise: cover * sec, face };
}

/** Nejmenší výška čela dutého okapu přes všechny okapy střechy (mm, zaokrouhleno). */
export function minHollowHeight(model: Model, roof: Roof, thickness: number): number {
  const geo = roofGeometry(model, roof);
  const mins = geo.planes
    .filter((p) => p.edge !== roof.joinRoof?.edge && !geo.edges[p.edge]?.gable)
    .flatMap((p) => hollowLevels(model, roof, { height: 0, thickness }, p.edge, geo)?.min ?? []);
  return Math.round(Math.max(0, ...mins));
}

export const hollowTooLow = (min: number) =>
  `Čelo okapu je moc nízké: nejméně jde ${min} mm. Výš by podhled narazil do střechy`;
