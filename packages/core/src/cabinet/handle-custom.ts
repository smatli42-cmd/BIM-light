// Vlastní madlo (STAV-p2b KOV, Rozhodl Code 3–5): umístění vlastní šablony s uložením „front“ na čele skříně. Osy
// šablony jako u J5: x = šířka madla, y = délka podél čela, z = odstup od líce ven. Svisle: y míří nahoru;
// vodorovně: y míří doprava a x dolů. Tělesa dělá společný převod dílů nábytku (item/shape-solids.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { prismsOf, shapeSolids } from '../item/shape-solids.ts';
import type { ItemShape } from '../item/types.ts';
import { meshSilhouette, type MeshPlacement, type MeshView } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import { toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { convexHull } from './sheet-hull.ts';
import type { CabinetSolid } from './solids.ts';

/** Tvar vlastního madla na čele; `flat` = vodorovně. */
export interface HandleShape {
  readonly shape: ItemShape;
  readonly flat: boolean;
}

/** Bod soustavy madla v lokální soustavě skříně; `box` = obálka madla před čelem. */
function toLocal(box: LocalBox, flat: boolean, q: Vec3): Vec3 {
  const y = box.y + box.dy - q.z;
  return flat ? { x: box.x + q.y, y, z: box.z + box.dz - q.x } : { x: box.x + q.x, y, z: box.z + q.y };
}

function handlePlacement(f: CabinetFrame, box: LocalBox, flat: boolean): MeshPlacement {
  const point = (q: Vec3): Vec3 => {
    const p = toLocal(box, flat, q);
    return { ...toPlan(f, p.x, p.y), z: f.z0 + p.z };
  };
  const o = point({ x: 0, y: 0, z: 0 });
  return {
    key: ['handle', o.x, o.y, o.z, f.ex.x, f.ex.y, flat].join(),
    point,
    dir: (v) => {
      const p = point(v);
      return { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z };
    },
    // Čelo má osu z ven a obě polohy madla jsou natočení, ne zrcadlení.
    mirror: false,
  };
}

/** Tělesa vlastního madla čela v modelu, díl z více kusů (oblouk) jedním obrysem: výběr `handle:<čelo>`; materiál podle role typu. */
export function customHandleSolids(
  model: Model,
  f: CabinetFrame,
  h: { frontId: string; typeId: string | null; box: LocalBox | null; custom?: HandleShape },
): CabinetSolid[] {
  if (!h.custom || !h.box) return [];
  const id = `handle:${h.frontId}`;
  const mats = (h.typeId && model.itemTypes[h.typeId]?.materials) || {};
  return shapeSolids(h.custom.shape, handlePlacement(f, h.box, h.custom.flat), {
    key: id,
    materialId: (role) => mats[role] ?? null,
    boardId: () => id,
  }).map((x) => (x.mesh ? x : { ...x, whole: x.key.replace(/#.*$/, '') }));
}

const FRONT: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

/** Skutečné obrysy dílů madla zepředu v soustavě šablony (rotace je kruh, ne čtverec obalu). */
export const shapeFrontOutlines = (shape: ItemShape): PlanePolygon[] =>
  shape.boxes.flatMap((b) =>
    b.mesh
      ? meshSilhouette(b.mesh, FRONT)
      : prismsOf(b).map((p) => ({ outer: convexHull([...p.a, ...p.b].map(FRONT.flat)), holes: [] })),
  );

/** Obrysy vlastního madla na čele v pohledu zepředu (x po šířce skříně, y = výška, mm); vestavěná úchytka žádné. */
export function customHandleOutlines(h: {
  readonly box: LocalBox | null;
  readonly custom?: HandleShape;
}): PlanePolygon[] {
  const { box, custom } = h;
  if (!box || !custom) return [];
  const ring = (r: readonly Vec2[]) =>
    r.map((q) => {
      const p = toLocal(box, custom.flat, { ...q, z: 0 });
      return { x: p.x, y: p.z };
    });
  return shapeFrontOutlines(custom.shape).map((o) => ({ outer: ring(o.outer), holes: o.holes.map(ring) }));
}
