// 3D tělesa zábradlí (katalog-schodiste S3): madlo, sloupky a výplň z jádra (railing/solids.ts), jedno těleso
// na materiál (ocel, sklo – průhledné podle materiálu); hrany = obrys sjednocení kusů (stair/solid-edges.ts). Zobrazí se jen zábradlí hlavní varianty ve viditelné
// vrstvě (kategorie railing), po filtru fáze, pravidlech grafiky a skrytí v pohledu.
import {
  categoryState,
  railingFacts,
  railingGeometry,
  railingSolids,
  resolveGraphics,
  solidEdges,
  stairTriangles,
  viewShows,
  type GraphicView,
  type Model,
  type Railing,
  type RailingSolid,
  type Vec3,
} from '@bim-light/core';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#6f7c87';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function railingSolids3d(model: Model, r: Railing): Solid[] {
  const g = railingGeometry(model, r);
  if (typeof g === 'string') return [];
  const byMat = new Map<string, RailingSolid[]>();
  const all = railingSolids(g.parts);
  for (const x of all) byMat.set(x.materialId ?? '', [...(byMat.get(x.materialId ?? '') ?? []), x]);
  return [...byMat].map(([materialId, list]) => {
    const mat = materialId ? model.materials[materialId] : undefined;
    return {
      elementId: r.id,
      materialId: materialId || null,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: list.flatMap((x) => stairTriangles(x).flatMap(flat)),
      edges: solidEdges(
        list,
        all.filter((x) => !list.includes(x)),
      ),
    };
  });
}

/** Zábradlí, která 3D pohled ukáže. */
export const shownRailings = (model: Model, view: GraphicView): Railing[] =>
  categoryState(model.display, view, 'railing').visible
    ? Object.values(model.railings ?? {}).filter(
        (r) =>
          r.variant.kind === 'main' &&
          viewShows(model, view, r.id) &&
          resolveGraphics(model.display, view, railingFacts(model, r)).effect.visible,
      )
    : [];
