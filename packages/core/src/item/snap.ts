// Přichytávání předmětů (Z3 opravy, připomínka uživatele 2026-12-21): při vkládání i přesunu se předmět
// přichytí zády k líci stěny, bokem k jiné skříni nebo předmětu a zarovná se s nimi. Stejný mechanismus
// jako skříně (cabinet/snap.ts, STAV-nabytek rozhodnutí 5 a 19): jen posun, natočení se nemění.
import { snapEdges, snapShift, type SnapEdge } from '../cabinet/snap.ts';
import type { CabinetFrame, LocalBox } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemFrame, itemShape } from './frame.ts';
import type { Item } from './types.ts';

/** Soustava a kvádr kusu pro přichycení (x od středu šířky, y od zad k čelu). */
function snapBox(f: { origin: Vec2; ex: Vec2; ey: Vec2 }, width: number, depth: number) {
  const frame: CabinetFrame = { origin: f.origin, ex: f.ex, ey: f.ey, z0: 0 };
  const box: LocalBox = { x: -width / 2, y: 0, z: 0, dx: width, dy: depth, dz: 0 };
  return { frame, box };
}

/**
 * Posun vkládaného kusu (bod = střed zadní hrany, natočení ve stupních, rozměr š × h) dorovnaný k hranám
 * stěn, skříní a předmětů podlaží; nulový, když nic není blíž než `tol`.
 */
export function snapItemPlace(
  model: Model,
  storeyId: Id,
  at: { point: Vec2; rotation: number; width: number; depth: number },
  tol: number,
  edges?: readonly SnapEdge[],
): Vec2 {
  const ghost = { point: at.point, rotation: at.rotation, mirrored: false, storeyId, elevation: 0 } as Item;
  const { frame, box } = snapBox(itemFrame(model, ghost, at.width), at.width, at.depth);
  return snapShift(frame, box, edges ?? snapEdges(model, storeyId), tol);
}

/** Posun přesouvaných předmětů `ids` o `v` dorovnaný přichycením prvního volně stojícího z nich. */
export function snapItemMove(
  model: Model,
  ids: readonly Id[],
  v: Vec2,
  tol: number,
  edges?: readonly SnapEdge[],
): Vec2 {
  const it = ids.map((id) => model.items?.[id]).find((x) => x && !x.mount && itemShape(model, x));
  const s = it && itemShape(model, it);
  if (!it || !s) return v;
  const f0 = itemFrame(model, it, s.width);
  const f = { ...f0, origin: { x: f0.origin.x + v.x, y: f0.origin.y + v.y } };
  const { frame, box } = snapBox(f, s.width, s.depth);
  const d = snapShift(frame, box, edges ?? snapEdges(model, it.storeyId, new Set(ids)), tol);
  return { x: v.x + d.x, y: v.y + d.y };
}
