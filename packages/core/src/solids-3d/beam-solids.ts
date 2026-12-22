// 3D těleso trámu (S4a): kvádr podél osy z jádra (beam/geometry.ts) se zakončením konců, v barvě materiálu
// typu; hrany = obvody stěn tělesa. Řez a ořezový kvádr ho oříznou jako střechu (clip-mesh.ts); klik vybere trám.
import { beamPartSolids, beamSection, beamTriangles } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c49a5c';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

export function beamSolids3d(model: Model, beam: Beam): Solid[] {
  // Profil (jekl, I, U, L – K3) = několik konvexních těles; obdélník = jedno.
  const solids = beamPartSolids(model, beam);
  const materialId = beamSection(model, beam).type?.materialId ?? null;
  const mat = materialId ? model.materials[materialId] : undefined;
  // Hrany = obvody stěn tělesa (i šikmých čel po zakončení konců).
  const edges = solids.flatMap((s) =>
    s.faces.flatMap((f) => f.flatMap((p, i) => flat([p, f[(i + 1) % f.length] as Vec3]))),
  );
  return [
    {
      elementId: beam.id,
      materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: solids.flatMap((s) => beamTriangles(s).flatMap(flat)),
      edges,
    },
  ];
}
