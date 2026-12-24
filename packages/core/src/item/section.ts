// Předmět v řezu a pohledu (STAV-predmety P2 1, uživatel 2026-12-12 „normální pohled na geometrii prvku“):
// kreslí se z 3D těles stejnou cestou jako skříň – plochy za rovinou promítnuté do hloubky pohledu (zakrývání
// podle hloubky, šikmé natočení = skutečný průmět), protnutý rovinou řezu = řezaný kus se šrafou materiálu
// role (Rozhodl Code 10). Vrstva Nábytek, skrytí v pohledu, hlavní varianta, funkce grafiky.
import { trimDetail, type TriMesh } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { meshCutAt, meshProjection, type MarkedProjection } from '../section/mesh-section.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { detailOf, subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { allItems, itemFacts } from './draw-view.ts';
import { placedMesh } from './mesh-place.ts';
import { itemSolids, type ItemSolid } from './solids.ts';
import type { Item } from './types.ts';

/** Předměty, které řez / pohled ukáže, s grafikou. */
export function sectionItems(m: Model, s: Section): { it: Item; g: ElementGraphics }[] {
  if (!subjectState(m.display, s, { kind: 'item', category: 'furniture' }).visible) return [];
  return allItems(m).flatMap((it) => {
    if (it.variant.kind !== 'main' || !viewShows(m, s, it.id)) return [];
    const g = resolveGraphics(m.display, s, itemFacts(m, it));
    return g.effect.visible ? [{ it, g }] : [];
  });
}

/** Síť tělesa v modelu; null = konvexní těleso. */
const meshOf = (x: ItemSolid): TriMesh | null => (x.mesh ? placedMesh(x.mesh.local, x.mesh.place) : null);

/** Tělesa předmětu v podrobnosti pohledu: lem je v hrubé vynechaný a ve střední jedna čára. */
const solidsIn = (m: Model, it: Item, s: Section): readonly ItemSolid[] =>
  trimDetail(
    itemSolids(m, it),
    detailOf(m.display, s),
    (x) => x.mesh?.local,
    (x, local) => (x.mesh ? { ...x, mesh: { ...x.mesh, local } } : x),
  );

/** Řezané kusy předmětu: jeden kus na materiál role (tělesa téže role se sjednotí). */
export function itemSectionCut(m: Model, it: Item, f: SectionFrame, s: Section): CutPiece[] {
  const byMat = new Map<string, ItemSolid[]>();
  for (const x of solidsIn(m, it, s)) {
    const k = x.materialId ?? '';
    byMat.set(k, [...(byMat.get(k) ?? []), x]);
  }
  return [...byMat].flatMap(([mat, xs]) => {
    const meshes = xs.flatMap((x) => meshOf(x) ?? []);
    const convex = xs.filter((x) => !x.mesh);
    return convexCut(
      it.id,
      mat,
      convex,
      f,
      s.range,
      meshes.length ? (p) => meshCutAt(meshes, f, p) : undefined,
    );
  });
}

/** Tělesa předmětu za rovinou promítnutá na výkres (plocha na těleso, u sítě i vyznačené hrany). */
export const itemSectionProjection = (m: Model, it: Item, f: SectionFrame, s: Section): MarkedProjection[] =>
  solidsIn(m, it, s).flatMap((x) => {
    if (x.inside) return [];
    const mesh = meshOf(x);
    return mesh ? meshProjection(it.id, mesh, f, s.range) : convexProjection(it.id, [x], f, s.range);
  });
