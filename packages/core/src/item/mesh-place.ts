// Umístění sítě předmětu v modelu (navrh-3d-tvary T1): posun a natočení kusu. Soustava kusu (x po šířce, y od
// zad k čelu, z nahoru) je levotočivá – čelo míří při natočení 0 k −y projektu – takže převod do modelu
// orientaci obrací vždy, jen u zrcadleného kusu ne.
import type { Vec3 } from '../covering/frame.ts';
import { mapMesh, type MeshPlacement, type TriMesh } from '../mesh/index.ts';
import { itemToPlan, type ItemFrame } from './frame.ts';

export function itemPlacement(f: ItemFrame): MeshPlacement {
  return {
    point: (q) => ({ ...itemToPlan(f, q.x, q.y), z: f.z0 + q.z }),
    dir: (v) => ({ x: f.ex.x * v.x + f.ey.x * v.y, y: f.ex.y * v.x + f.ey.y * v.y, z: v.z }),
    mirror: f.ex.x * f.ey.y - f.ex.y * f.ey.x < 0,
  };
}

/** Trojúhelníky umístěné sítě jako stěny (obálky, výběr v editoru skříně). */
export function placedFaces(local: TriMesh, place: MeshPlacement): Vec3[][] {
  const m = mapMesh(local, place.point, place.mirror);
  const out: Vec3[][] = [];
  for (let i = 0; i + 2 < m.triangles.length; i += 3)
    out.push([0, 1, 2].map((k) => m.points[m.triangles[i + k] as number] as Vec3));
  return out;
}
