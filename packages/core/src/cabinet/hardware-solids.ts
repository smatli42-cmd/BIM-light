// Kování skříně jako tělesa (řez, pohled, 3D, IFC; půdorys hardware-draw.ts): úchytky `handle:<čelo>`, kování na
// dílcích `fit:<id>:<položka>` a pojezdy posuvných dveří. Tvar dává hardware-shape.ts, vlastní madlo od AI má
// svůj (handle-custom.ts); dosavadní kvádry zůstávají pro hlídání nárazu a hrubou podrobnost (withBulk).
import type { Model } from '../model/types.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { cabinetHandles } from './handles.ts';
import { customHandleSolids } from './handle-custom.ts';
import { clipBoxByRoof } from './clip.ts';
import { fittingPlace, isTurned } from './fitting-side.ts';
import { fittingItems, fittingSolidId, type FittingItem } from './fittings.ts';
import { boxOutline, cabinetFrame, type CabinetFrame, type LocalBox } from './frame.ts';
import { fittingParts3d, handleParts } from './hardware-shape.ts';
import { boxLoft, partSolids, type ShapePart } from './shape-pieces.ts';
import { withBulk } from './shape-section.ts';
import { slidingPieces } from './sliding-tracks.ts';
import type { CabinetCut, CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Kvádr kování oříznutý šikminou. */
function boxSolids(f: CabinetFrame, id: string, k: LocalBox, roof: readonly RoofFace[]): CabinetSolid[] {
  const z0 = f.z0 + k.z;
  const r = clipBoxByRoof(boxOutline(f, k), z0, z0 + k.dz, roof);
  return r.pieces.map((faces, i) => ({
    ...{ faces, key: i ? `${id}:${i + 1}` : id, boardId: id, materialId: null, clipped: r.cut },
  }));
}

/** Tvar kování na dílci: počítá se na přední ploše, na jiné straně desky se otočí celá soustava (fitting-side.ts). */
function shapedFitting(f: CabinetFrame, c: Cabinet, it: FittingItem) {
  const x = c.fittings?.find((y) => y.id === it.fittingId);
  const host = c.boards.find((b) => b.id === x?.host);
  const at = x && host && isTurned(c, x) ? fittingPlace(c, host, x) : null;
  const parts = fittingParts3d(it.kind, at ? it.boxes.map(at.to) : it.boxes);
  return parts && { parts, frame: at ? at.frame(f) : f };
}

export function hardwareSolids(model: Model, c: Cabinet, cut: CabinetCut): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const boxed = (id: string, k: LocalBox) => boxSolids(f, id, k, cut.faces);
  const shaped = (id: string, parts: readonly ShapePart[], boxes: readonly LocalBox[], frame = f) =>
    withBulk(
      partSolids(frame, parts, { id, materialId: null, roof: cut.faces }),
      boxes.flatMap((k) => boxed(id, k).map((x) => x.faces)),
    );
  const handles = cabinetHandles(c, model);
  return [
    ...handles.flatMap((h) => customHandleSolids(model, f, h)),
    ...handles.flatMap((h) =>
      h.custom || !h.box ? [] : shaped(`handle:${h.frontId}`, handleParts(h.kind, h.box, h.low), [h.box]),
    ),
    ...slidingPieces(c).flatMap((r) =>
      shaped(
        r.id,
        r.parts.map((boxes) => ({ part: '', lofts: boxes.map(boxLoft) })),
        r.bulk,
      ),
    ),
    ...fittingItems(c).flatMap((it) => {
      const s = shapedFitting(f, c, it);
      return s
        ? shaped(fittingSolidId(it, 0), s.parts, it.boxes, s.frame)
        : it.boxes.flatMap((k, j) => boxed(fittingSolidId(it, j), k));
    }),
  ];
}
