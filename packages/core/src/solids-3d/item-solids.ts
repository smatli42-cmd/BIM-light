// 3D tělesa předmětů – volný nábytek P1 (STAV-predmety 6): kvádry šablony z jádra (item/solids.ts),
// seskupené po materiálech role; role bez materiálu (čalounění, matrace) dostane neutrální barvu role.
// Jen předměty hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech grafiky a skrytí v pohledu.
import type { Vec3 } from '../covering/frame.ts';
import { openMoves, movedSolid } from '../cabinet/open.ts';
import { itemFacts } from '../item/draw-view.ts';
import { faceOf } from '../item/mount-types.ts';
import { itemRoleColor } from '../item/role-color.ts';
import { type ItemSolid, itemSolids } from '../item/solids.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { solidEdges } from '../stair/solid-edges.ts';
import { stairTriangles } from '../stair/solids.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { meshPart } from './item-mesh.ts';
import { materialOpacity, type Solid } from './solids.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/** Tělesa kusu; při otevřených skříních jede kus uložený na dvířkách nebo čele zásuvky s ním. */
function solidsOf(model: Model, it: Item, open: boolean): ItemSolid[] {
  const all = itemSolids(model, it).filter((k) => !k.inside);
  const host = open ? faceOf(it)?.host : undefined;
  const c = host && 'board' in host ? model.cabinets?.[host.board[0]] : undefined;
  const mv = c && host && 'board' in host ? openMoves(model, c).get(host.board[1]) : undefined;
  return mv ? all.map((s) => movedSolid(s, mv)) : all;
}

export function itemSolids3d(model: Model, it: Item, open = false): Solid[] {
  const groups = new Map<string, ItemSolid[]>();
  for (const x of solidsOf(model, it, open)) {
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
