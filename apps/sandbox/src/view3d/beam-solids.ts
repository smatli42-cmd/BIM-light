// 3D těleso trámu (S4a): kvádr podél osy z jádra (beam/geometry.ts) v barvě materiálu typu; hrany = 12 hran
// kvádru. Řez a ořezový kvádr ho oříznou jako střechu (clip-mesh.ts); klik vybere trám.
import { beamSection, beamSolid, beamTriangles, type Beam, type Model, type Vec3 } from '@bim-light/core';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c49a5c';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function beamSolids3d(model: Model, beam: Beam): Solid[] {
  const s = beamSolid(model, beam);
  const materialId = beamSection(model, beam).type?.materialId ?? null;
  const mat = materialId ? model.materials[materialId] : undefined;
  const [p, q] = [s.startRing, s.endRing];
  const edges = [0, 1, 2, 3].flatMap((i) => {
    const j = (i + 1) % 4;
    return flat([p[i], p[j], q[i], q[j], p[i], q[i]] as Vec3[]);
  });
  return [
    {
      elementId: beam.id,
      materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: beamTriangles(s).flatMap(flat),
      edges,
    },
  ];
}
