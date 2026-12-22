// Díl šablony jako sítě pro odečítání (STAV-tvary-3d O): kvádr, válec a obrys jsou konvexní hranoly, oblé tvary síť už mají.
import type { Vec3 } from '../covering/frame.ts';
import { facesMesh, type TriMesh } from '../mesh/index.ts';
import { prism } from '../stair/prism.ts';
import type { PartSolid } from './parts.ts';
import { partUnits } from './plan-units.ts';
import type { SolidPiece } from './shapes.ts';

/** Podstavy kvádru nebo zaobleného kvádru. */
export function boxPiece(s: PartSolid): SolidPiece {
  const ring = partUnits({ ...s, z: 0, dz: 0 })[0]?.poly.outer ?? [];
  const lift = (z: number): Vec3[] => ring.map((p) => ({ ...p, z }));
  return { a: lift(s.z), b: lift(s.z + s.dz) };
}

/** Sítě dílu; víc sítí se při odečítání sjednotí. */
export function partMeshes(s: PartSolid): TriMesh[] {
  if (s.mesh) return [s.mesh];
  const pieces = s.pieces?.length ? s.pieces : [boxPiece(s)];
  return pieces.map((p) => facesMesh(prism([...p.a], [...p.b])));
}
