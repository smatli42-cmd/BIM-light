// 3D tělesa předmětů – volný nábytek P1 (STAV-predmety 6): kvádry šablony z jádra (item/solids.ts),
// seskupené po materiálech role; role bez materiálu (čalounění, matrace) dostane neutrální barvu role.
// Jen předměty hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech grafiky a skrytí v pohledu.
import {
  subjectState,
  itemFacts,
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

/** Barva role bez materiálu (látka, matrace) – jen náhled ve 3D, materiál se dá zvolit v typu. */
const ROLE_COLOR: Readonly<Record<string, string>> = {
  upholstery: '#9aa3ad',
  mattress: '#f1efe9',
  // Spotřebiče (S1, Rozhodl Code 8): nerezové tělo, černé sklo čela a varné desky, tmavý ovládací pás.
  casing: '#c9cdd2',
  front: '#202428',
  control: '#3a3f45',
  handle: '#b9bdc2',
  glass: '#15171a',
};
export const FALLBACK_COLOR = '#d9cbb2';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function itemSolids3d(model: Model, it: Item): Solid[] {
  const groups = new Map<string, ItemSolid[]>();
  for (const x of itemSolids(model, it)) {
    const key = x.materialId ?? `role:${x.role}`;
    groups.set(key, [...(groups.get(key) ?? []), x]);
  }
  return [...groups].flatMap(([key, list]) => {
    const materialId = list[0]?.materialId ?? null;
    const mat = materialId ? model.materials[materialId] : undefined;
    const base = {
      elementId: it.id,
      materialId,
      color: mat?.color ?? ROLE_COLOR[key.slice(5)] ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
    };
    const flats = list.filter((x) => !x.mesh);
    const round = meshPart(list);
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
