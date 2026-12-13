// 3D tělesa skříní (návrh nábytku N1): jeden kvádr na dílec z jádra (cabinet/solids.ts; otevřená dvířka
// open.ts), tělesa seskupená
// po materiálech; hrany = obrysy dílců. Jen skříně hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech
// grafiky a skrytí v pohledu.
import {
  cabinetEdges,
  cabinetFacts,
  cabinetSolids,
  openCabinetSolids,
  subjectState,
  resolveGraphics,
  stairTriangles,
  viewShows,
  type Cabinet,
  type CabinetSolid,
  type GraphicView,
  type Model,
  type Vec3,
} from '@bim-light/core';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#d9cbb2';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function cabinetSolids3d(model: Model, c: Cabinet, open = false): Solid[] {
  const all = open ? openCabinetSolids(model, c) : cabinetSolids(model, c);
  const byMat = new Map<string, CabinetSolid[]>();
  for (const x of all) byMat.set(x.materialId ?? '', [...(byMat.get(x.materialId ?? '') ?? []), x]);
  return [...byMat].map(([materialId, list]) => {
    const mat = materialId ? model.materials[materialId] : undefined;
    return {
      elementId: c.id,
      materialId: materialId || null,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: list.flatMap((x) => stairTriangles(x).flatMap(flat)),
      // Hrany každého dílce zvlášť (spáry mezi deskami vidět, švy kusů dílce s výřezem ne).
      edges: cabinetEdges(list),
    };
  });
}

/** Skříně, které 3D pohled ukáže. */
export const shownCabinets = (model: Model, view: GraphicView): Cabinet[] =>
  subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' }).visible
    ? Object.values(model.cabinets ?? {}).filter(
        (c) =>
          c.variant.kind === 'main' &&
          viewShows(model, view, c.id) &&
          resolveGraphics(model.display, view, cabinetFacts(c)).effect.visible,
      )
    : [];
