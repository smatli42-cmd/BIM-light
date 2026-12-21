// 3D tělesa předmětu (STAV-predmety P1, akceptační list 6): kvádry šablony v soustavě kusu (natočení,
// zrcadlení), u kvádru `round` válec (J3); materiál podle role typu; role bez materiálu nese jen klíč role
// (barvu dá 3D).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { clipBoxByRoof } from '../cabinet/clip.ts';
import type { Vec3 } from '../covering/frame.ts';
import { prism } from '../stair/prism.ts';
import type { CabinetSolid } from '../cabinet/solids.ts';
import type { MeshPlacement, TriMesh } from '../mesh/index.ts';
import { itemFrame, itemShape, itemToPlan, type ItemFrame } from './frame.ts';
import { itemPlacement, placedFaces } from './mesh-place.ts';
import type { Item, ItemBox } from './types.ts';

export interface ItemSolid extends CabinetSolid {
  readonly role: string;
  /** Těleso ze sítě: síť v soustavě kusu (sdílená stejnými kusy) a její umístění; `faces` = trojúhelníky. */
  readonly mesh?: { readonly local: TriMesh; readonly place: MeshPlacement };
}

/** Počet stran válce (krytka průchodky). */
const ROUND_SIDES = 24;

export const rectRing = (b: ItemBox): Vec2[] => [
  { x: b.x, y: b.y },
  { x: b.x + b.dx, y: b.y },
  { x: b.x + b.dx, y: b.y + b.dy },
  { x: b.x, y: b.y + b.dy },
];

export const roundRing = (b: ItemBox): Vec2[] =>
  Array.from({ length: ROUND_SIDES }, (_, i) => {
    const t = (2 * Math.PI * i) / ROUND_SIDES;
    return { x: b.x + (b.dx / 2) * (1 + Math.cos(t)), y: b.y + (b.dy / 2) * (1 + Math.sin(t)) };
  });

/** Hranoly tělesa jiného tvaru (PS3) v modelu; klíč prvního kusu bez přípony, další `#2`… */
function pieceSolids(f: ItemFrame, it: Item, b: ItemBox, i: number, materialId: string | null): ItemSolid[] {
  const toModel = (q: Vec3): Vec3 => ({ ...itemToPlan(f, q.x, q.y), z: f.z0 + q.z });
  return (b.pieces ?? []).map((pc, k) => ({
    faces: prism(pc.a.map(toModel), pc.b.map(toModel)),
    key: k ? `item:${it.id}:${i}#${k + 1}` : `item:${it.id}:${i}`,
    boardId: `${b.role}:${i}`,
    materialId,
    clipped: false,
    role: b.role,
  }));
}

/** Těleso ze sítě: trojúhelníky v modelu se spočítají, až je někdo chce (řez a 3D berou síť přímo). */
function meshSolid(f: ItemFrame, it: Item, b: ItemBox, i: number, materialId: string | null): ItemSolid[] {
  const local = b.mesh;
  if (!local) return [];
  const place = itemPlacement(f);
  let faces: Vec3[][] | null = null;
  return [
    {
      get faces() {
        return (faces ??= placedFaces(local, place));
      },
      key: `item:${it.id}:${i}`,
      boardId: `${b.role}:${i}`,
      materialId,
      clipped: false,
      role: b.role,
      mesh: { local, place },
    },
  ];
}

export function itemSolids(m: Model, it: Item): ItemSolid[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  const mats = m.itemTypes[it.typeId]?.materials ?? {};
  return s.boxes.flatMap((b, i) => {
    if (b.mesh) return meshSolid(f, it, b, i, mats[b.role] ?? null);
    if (b.pieces) return pieceSolids(f, it, b, i, mats[b.role] ?? null);
    if (b.dx <= 0 || b.dy <= 0 || b.dz <= 0) return [];
    const ring: Vec2[] = (b.round ? roundRing(b) : rectRing(b)).map((q) => itemToPlan(f, q.x, q.y));
    const ccw = signedArea(ring) > 0 ? ring : [...ring].reverse();
    const [faces] = clipBoxByRoof(ccw, f.z0 + b.z, f.z0 + b.z + b.dz, []).pieces;
    if (!faces) return [];
    return [
      {
        faces,
        key: `item:${it.id}:${i}`,
        boardId: `${b.role}:${i}`,
        materialId: mats[b.role] ?? null,
        clipped: false,
        role: b.role,
      },
    ];
  });
}
