// 3D tělesa předmětu (STAV-predmety P1, akceptační list 6): kvádry šablony v soustavě kusu (natočení,
// zrcadlení), materiál podle role typu; role bez materiálu nese jen klíč role (barvu dá 3D).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { clipBoxByRoof } from '../cabinet/clip.ts';
import type { CabinetSolid } from '../cabinet/solids.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import type { Item } from './types.ts';

export interface ItemSolid extends CabinetSolid {
  readonly role: string;
}

export function itemSolids(m: Model, it: Item): ItemSolid[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  const mats = m.itemTypes[it.typeId]?.materials ?? {};
  return s.boxes.flatMap((b, i) => {
    if (b.dx <= 0 || b.dy <= 0 || b.dz <= 0) return [];
    const ring: Vec2[] = [
      itemToPlan(f, b.x, b.y),
      itemToPlan(f, b.x + b.dx, b.y),
      itemToPlan(f, b.x + b.dx, b.y + b.dy),
      itemToPlan(f, b.x, b.y + b.dy),
    ];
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
