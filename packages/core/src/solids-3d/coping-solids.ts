// Oplechování koruny stěny ve 3D (STAV-plocha-strecha P2, akceptační list 4): obecné těleso z jádra
// (deska plechu a okapní nosy, copingMesh), barva materiálu plechu.
import type { Model } from '../model/types.ts';
import { copingMesh, copingShape } from '../parapet/coping.ts';
import type { Wall } from '../wall/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#a7adb3';

export function copingSolids(model: Model, wall: Wall): Solid[] {
  const s = wall.coping ? copingShape(model, wall) : null;
  if (!s) return [];
  const mat = model.materials[s.materialId];
  const { mesh, edges } = copingMesh(s);
  return [
    {
      elementId: wall.id,
      materialId: s.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh,
      edges,
    },
  ];
}
