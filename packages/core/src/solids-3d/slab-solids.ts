// 3D tělesa desek (strop, základová deska, skladba podlahy) spočítaná z modelu: každá vrstva skladby je
// samostatné těleso s barvou svého materiálu, vrstvy jdou od spodního líce nahoru (skladba desky je od spodu),
// horní líc = úroveň podlaží + odsazení (slabLevels z jádra). Půdorys = obrys desky minus otvory v desce
// (D3, svislý řez přes celou tloušťku).
import { slopedSlabMeshes } from '../flat-roof/solid.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { slabCutsByWalls } from '../junction/slab-wall.ts';
import type { Model } from '../model/types.ts';
import { ceilingLayers, isLayeredCeiling, openedCeiling } from '../slab-roof/solids.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab as SlabElement } from '../slab/types.ts';
import { ceilingEdges } from './ceiling-edges.ts';
import { ceilingLayerMesh } from './ceiling-mesh.ts';
import { footingCutters, type TaperCutter } from './footing-solids.ts';
import { loftEdges, loftMesh } from './loft-mesh.ts';
import { taperedLayer } from './slab-taper.ts';
import { sliceLayer } from './slice.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c8c8c8';

/** Tělesa jedné desky (po vrstvách skladby, zdola); `holes` = obrysy otvorů v desce, které ji prořízne. */
export function slabSolids(
  model: Model,
  slab: SlabElement,
  holes: readonly (readonly Vec2[])[] = [],
): Solid[] {
  const joined = isLayeredCeiling(model, slab)
    ? joinedSolids(model, slab, [...holes, ...(slab.holes ?? [])])
    : null;
  if (joined) return joined;
  const sloped = slopedSolids(model, slab, [...holes, ...(slab.holes ?? [])]);
  if (sloped) return sloped;
  const type = model.slabTypes[slab.typeId];
  const comp = type ? model.compositions[type.compositionId] : undefined;
  if (!comp) return [];
  const lv = slabLevels(model, slab);
  // Ostrovy podlahy (sloup v místnosti) prořízne stejně jako otvor v desce.
  const cutters: TaperCutter[] = [
    ...[...holes, ...(slab.holes ?? [])].map((footprint) => ({
      footprint,
      bottom: lv.bottom - 1,
      top: lv.top + 1,
    })),
    // Vrstvy stěn s předností (zateplení přes čelo desky) desku ořízly – pravidlo z jádra.
    ...slabCutsByWalls(model, slab.id).map((c) => ({
      footprint: c.footprint,
      bottom: c.bottom <= lv.bottom ? lv.bottom - 1 : c.bottom,
      top: c.top >= lv.top ? lv.top + 1 : c.top,
    })),
    // Deska končí u líce základu, který jí prochází (návrh základů 3.7).
    ...footingCutters(model, slab),
  ];
  let z = lv.bottom;
  return comp.layers.flatMap((layer) => {
    const z0 = z;
    z += layer.thickness;
    const materialId = layer.materialId ?? null;
    const taper = taperedLayer(slab.outline, z0, z, cutters);
    const slabs = taper ? [] : sliceLayer([slab.outline], z0, z, cutters);
    if (!slabs.length && !taper?.length) return [];
    const mat = materialId ? model.materials[materialId] : undefined;
    return [
      {
        elementId: slab.id,
        materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs,
        ...(taper && { mesh: loftMesh(taper), edges: loftEdges(taper) }),
      },
    ];
  });
}

/** Deska ploché střechy se spádem (plocha-strecha P1): vrstvy jako obecná tělesa z jádra. */
function slopedSolids(model: Model, slab: SlabElement, holes: readonly (readonly Vec2[])[]): Solid[] | null {
  const meshes = slopedSlabMeshes(model, slab, holes);
  return (
    meshes?.map((l) => {
      const mat = l.materialId ? model.materials[l.materialId] : undefined;
      return {
        elementId: slab.id,
        materialId: l.materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs: [],
        mesh: l.mesh,
        edges: l.edges,
      };
    }) ?? null
  );
}

/**
 * Strop napojený na střechu (jádro slab-roof/): vrstvy jako obecná tělesa oříznutá pokosem; hrany = spodní
 * líc první a horní líc poslední vrstvy a svislé spoje; otvory (půdní schody) se vyříznou (ceiling-mesh.ts, přes
 * okraj stropu už v půdorysu – openedCeiling); null = strop napojený není.
 */
function joinedSolids(model: Model, slab: SlabElement, all: readonly (readonly Vec2[])[]): Solid[] | null {
  if (!ceilingLayers(model, slab).length) return null;
  const whole = openedCeiling(model, slab, all);
  const { layers, inner: holes } = openedCeiling(model, slab, all, slabCutsByWalls(model, slab.id));
  const [first, last] = [layers[0], layers[layers.length - 1]];
  if (!first || !last) return [];
  const edges = ceilingEdges(whole.layers, layers, holes);
  return layers
    .flatMap((l) => l.solids)
    .map((p, i) => {
      const mat = model.materials[p.materialId];
      return {
        elementId: slab.id,
        materialId: p.materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs: [],
        mesh: ceilingLayerMesh(p.bottom, p.top, holes, p.inner),
        ...(i === 0 && { edges }),
      };
    });
}
