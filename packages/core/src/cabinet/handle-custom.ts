// Vlastní madlo (STAV-p2b KOV, Rozhodl Code 3–5): tělesa vlastní šablony s uložením „front“ přenesená na čelo
// skříně. Osy šablony jako u J5: x = šířka madla, y = délka podél čela, z = odstup od líce ven. Svisle: y míří
// nahoru; vodorovně: y míří doprava a x dolů. Kvádr úchytky (obálka) určí polohu, tělesa jdou do 3D, řezu
// a pohledu jako hranoly v lokální soustavě skříně.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { rectRing, roundRing } from '../item/solids.ts';
import type { ItemBox, ItemShape } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { prism } from '../stair/prism.ts';
import { toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import type { CabinetSolid } from './solids.ts';

/** Konvexní hranol vlastního madla v lokální soustavě skříně; role = role materiálu šablony. */
export interface HandlePiece {
  readonly a: readonly Vec3[];
  readonly b: readonly Vec3[];
  readonly role: string;
}

/** Hranoly tělesa šablony v soustavě kusu (kvádr, válec nebo PS3 hranoly). */
function itemPrisms(b: ItemBox): { a: readonly Vec3[]; b: readonly Vec3[] }[] {
  if (b.pieces) return b.pieces.map((p) => ({ a: p.a, b: p.b }));
  if (b.dx <= 0 || b.dy <= 0 || b.dz <= 0) return [];
  const ring: Vec2[] = b.round ? roundRing(b) : rectRing(b);
  return [{ a: ring.map((q) => ({ ...q, z: b.z })), b: ring.map((q) => ({ ...q, z: b.z + b.dz })) }];
}

/** Bod soustavy madla v lokální soustavě skříně; `box` = obálka madla před čelem. */
function toLocal(box: LocalBox, flat: boolean, q: Vec3): Vec3 {
  const y = box.y + box.dy - q.z;
  return flat ? { x: box.x + q.y, y, z: box.z + box.dz - q.x } : { x: box.x + q.x, y, z: box.z + q.y };
}

/** Tělesa vlastního madla na čele (obálka `box`, `flat` = vodorovně). */
export function customHandlePieces(shape: ItemShape, box: LocalBox, flat: boolean): HandlePiece[] {
  return shape.boxes.flatMap((b) =>
    itemPrisms(b).map((p) => ({
      a: p.a.map((q) => toLocal(box, flat, q)),
      b: p.b.map((q) => toLocal(box, flat, q)),
      role: b.role,
    })),
  );
}

/** Tělesa vlastního madla čela v modelu: klíč `handle:<čelo>`, další kusy `:2`…; materiál podle role typu. */
export function customHandleSolids(
  model: Model,
  f: CabinetFrame,
  h: { frontId: string; typeId: string | null; pieces?: readonly HandlePiece[] },
): CabinetSolid[] {
  const id = `handle:${h.frontId}`;
  const mats = (h.typeId && model.itemTypes[h.typeId]?.materials) || {};
  const toModel = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  return (h.pieces ?? []).map((p, i) => ({
    faces: prism(p.a.map(toModel), p.b.map(toModel)),
    key: i ? `${id}:${i + 1}` : id,
    boardId: id,
    materialId: mats[p.role] ?? null,
    clipped: false,
  }));
}
