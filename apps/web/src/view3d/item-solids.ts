// 3D tělesa předmětů – volný nábytek P1 (STAV-predmety 6): kvádry šablony z jádra (item/solids.ts),
// seskupené po materiálech role; role bez materiálu (čalounění, matrace) dostane neutrální barvu role.
// Jen předměty hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech grafiky a skrytí v pohledu.
import {
  subjectState,
  itemFacts,
  itemRoleColor,
  itemSolids,
  resolveGraphics,
  solidEdges,
  stairTriangles,
  viewShows,
  type GraphicView,
  type Item,
  type ItemSolid,
  type Model,
  type Vec3,
} from '@bim-light/core';
import { meshPart } from './item-mesh.ts';
import { materialOpacity, type Solid } from './solids.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function itemSolids3d(model: Model, it: Item): Solid[] {
  const groups = new Map<string, ItemSolid[]>();
  for (const x of itemSolids(model, it).filter((k) => !k.inside)) {
    const key = x.materialId ?? `role:${x.role}`;
    groups.set(key, [...(groups.get(key) ?? []), x]);
  }
  const material = (x: ItemSolid) => (x.materialId ? model.materials[x.materialId] : undefined);
  const hiding = [...groups.values()].flat().filter((x) => x.mesh && materialOpacity(material(x)) >= 1);
  return [...groups].flatMap(([, list]) => {
    const materialId = list[0]?.materialId ?? null;
    const mat = list[0] && material(list[0]);
    const base = {
      elementId: it.id,
      materialId,
      color: mat?.color ?? itemRoleColor(model, it, list[0]?.role ?? ''),
      opacity: materialOpacity(mat),
      slabs: [],
    };
    const flats = list.filter((x) => !x.mesh);
    const round = meshPart(list, { hiding });
    return [
      ...(flats.length
        ? [
            {
              ...base,
              mesh: flats.flatMap((x) => stairTriangles(x).flatMap(flat)),
              edges: flats.flatMap((x) => solidEdges([x])),
            },
          ]
        : []),
      ...(round ? [{ ...base, ...round }] : []),
    ];
  });
}

/** Předměty, které 3D pohled ukáže. */
export const shownItems = (model: Model, view: GraphicView): Item[] =>
  subjectState(model.display, view, { kind: 'item', category: 'furniture' }).visible
    ? Object.values(model.items ?? {}).filter(
        (it) =>
          it.variant.kind === 'main' &&
          viewShows(model, view, it.id) &&
          resolveGraphics(model.display, view, itemFacts(model, it)).effect.visible,
      )
    : [];
