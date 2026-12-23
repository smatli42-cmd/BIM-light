// 3D tělesa desek (strop, základová deska, skladba podlahy) spočítaná z modelu: každá vrstva skladby je
// samostatné těleso s barvou svého materiálu, vrstvy jdou od spodního líce nahoru (skladba desky je od spodu),
// horní líc = úroveň podlaží + odsazení (slabLevels z jádra). Půdorys = obrys desky minus otvory v desce
// (D3, svislý řez přes celou tloušťku).
import type { Vec3 } from '../covering/frame.ts';
import { slopedSlabMeshes } from '../flat-roof/solid.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { slabCutsByWalls } from '../junction/slab-wall.ts';
import type { Model } from '../model/types.ts';
import { ceilingSolids } from '../slab-roof/solids.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab as SlabElement } from '../slab/types.ts';
import { ceilingLayerMesh } from './ceiling-mesh.ts';
import { footingCutters } from './footing-solids.ts';
import { sliceLayer, type Cutter } from './slice.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c8c8c8';

/** Tělesa jedné desky (po vrstvách skladby, zdola); `holes` = obrysy otvorů v desce, které ji prořízne. */
export function slabSolids(
  model: Model,
  slab: SlabElement,
  holes: readonly (readonly Vec2[])[] = [],
): Solid[] {
  const joined = slab.roofJoin ? joinedSolids(model, slab, [...holes, ...(slab.holes ?? [])]) : [];
  if (joined.length) return joined;
  const sloped = slopedSolids(model, slab);
  if (sloped) return sloped;
  const type = model.slabTypes[slab.typeId];
  const comp = type ? model.compositions[type.compositionId] : undefined;
  if (!comp) return [];
  const lv = slabLevels(model, slab);
  // Ostrovy podlahy (sloup v místnosti) prořízne stejně jako otvor v desce.
  const cutters: Cutter[] = [
    ...[...holes, ...(slab.holes ?? [])].map((footprint) => ({
      footprint,
      bottom: lv.bottom - 1,
      top: lv.top + 1,
    })),
    // Vrstvy stěn s předností (zateplení přes čelo desky) desku ořízly – pravidlo z jádra.
    ...slabCutsByWalls(model, slab.id).map((c) => ({
      footprint: c.footprint,
      bottom: lv.bottom - 1,
      top: lv.top + 1,
    })),
  ];
  let z = lv.bottom;
  return comp.layers.flatMap((layer) => {
    const z0 = z;
    z += layer.thickness;
    const materialId = layer.materialId ?? null;
    // Štěrk a podsyp končí u líce základu (návrh základů 3.7).
    const footings = footingCutters(model, slab, materialId);
    const slabs = sliceLayer([slab.outline], z0, z, [...cutters, ...footings]);
    if (!slabs.length) return [];
    const mat = materialId ? model.materials[materialId] : undefined;
    return [
      {
        elementId: slab.id,
        materialId,
        color: mat?.color ?? FALLBACK_COLOR,
        opacity: materialOpacity(mat),
        slabs,
      },
    ];
  });
}

/** Deska ploché střechy se spádem (plocha-strecha P1): vrstvy jako obecná tělesa z jádra. */
function slopedSolids(model: Model, slab: SlabElement): Solid[] | null {
  const meshes = slopedSlabMeshes(model, slab);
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

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/** Obvod plochy jako úsečky. */
const ring = (pts: readonly Vec3[]) => pts.flatMap((p, i) => flat([p, pts[(i + 1) % pts.length] as Vec3]));

/**
 * Strop napojený na střechu (jádro slab-roof/): vrstvy jako obecná tělesa oříznutá pokosem; hrany = spodní
 * líc první a horní líc poslední vrstvy a svislé spoje; otvory (půdní schody) se vyříznou (ceiling-mesh.ts).
 */
function joinedSolids(model: Model, slab: SlabElement, holes: readonly (readonly Vec2[])[]): Solid[] {
  const parts = ceilingSolids(model, slab);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first || !last) return [];
  const edges = [
    ...ring(first.bottom),
    ...ring(last.top),
    ...holes.flatMap((h) => [
      ...ring(h.map((q) => ({ ...q, z: first.bottom[0]?.z ?? 0 }))),
      ...ring(h.map((q) => ({ ...q, z: last.top[0]?.z ?? 0 }))),
    ]),
    ...(first.bottom.length === last.top.length
      ? first.bottom.flatMap((p, i) => flat([p, last.top[i] as Vec3]))
      : []),
  ];
  return parts.map((p, i) => {
    const mat = model.materials[p.materialId];
    return {
      elementId: slab.id,
      materialId: p.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: ceilingLayerMesh(p.bottom, p.top, holes),
      ...(i === 0 && { edges }),
    };
  });
}
