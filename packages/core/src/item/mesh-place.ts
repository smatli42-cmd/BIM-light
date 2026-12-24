// Umístění sítě předmětu v modelu (navrh-3d-tvary T1): posun a natočení kusu. Soustava kusu (x po šířce, y od
// zad k čelu, z nahoru) je levotočivá – čelo míří při natočení 0 k −y projektu – takže převod do modelu
// orientaci obrací vždy, jen u zrcadleného kusu ne.
import type { Vec3 } from '../covering/frame.ts';
import {
  mapMesh,
  trimDetail,
  type Cord,
  type MeshPlacement,
  type TrimDetail,
  type TriMesh,
} from '../mesh/index.ts';
import { itemToPlan, type ItemFrame } from './frame.ts';

export function itemPlacement(f: ItemFrame): MeshPlacement {
  return {
    key: [f.origin.x, f.origin.y, f.ex.x, f.ex.y, f.ey.x, f.ey.y, f.width, f.z0].join(),
    point: (q) => ({ ...itemToPlan(f, q.x, q.y), z: f.z0 + q.z }),
    dir: (v) => ({ x: f.ex.x * v.x + f.ey.x * v.y, y: f.ex.y * v.x + f.ey.y * v.y, z: v.z }),
    mirror: f.ex.x * f.ey.y - f.ex.y * f.ey.x < 0,
  };
}

const PLACED = new WeakMap<TriMesh, Map<string, TriMesh>>();

/** Síť v modelu; stejné místo = stejný objekt (řez, pohled a přichytávání ji nepočítají znovu). */
export function placedMesh(local: TriMesh, place: MeshPlacement): TriMesh {
  const byPlace = PLACED.get(local) ?? new Map<string, TriMesh>();
  PLACED.set(local, byPlace);
  const old = byPlace.get(place.key);
  if (old) return old;
  const m = mapMesh(local, place.point, place.mirror);
  if (byPlace.size >= 200) byPlace.clear();
  byPlace.set(place.key, m);
  return m;
}

interface Trimmed {
  readonly mesh?: { readonly local: TriMesh; readonly place: MeshPlacement };
  readonly cord?: Cord;
}

/** Tělesa předmětu nebo skříně v podrobnosti pohledu: lem je v hrubé vynechaný a ve střední jedna čára. */
export const trimmedSolids = <T extends Trimmed>(solids: readonly T[], detail: TrimDetail): readonly T[] =>
  trimDetail(
    solids,
    detail,
    (x) => x.mesh?.local,
    (x, local) => (x.mesh ? { ...x, mesh: { ...x.mesh, local } } : x),
  );

/** Trojúhelníky umístěné sítě jako stěny (obálky, výběr v editoru skříně). */
export function placedFaces(local: TriMesh, place: MeshPlacement): Vec3[][] {
  const m = placedMesh(local, place);
  const out: Vec3[][] = [];
  for (let i = 0; i + 2 < m.triangles.length; i += 3)
    out.push([0, 1, 2].map((k) => m.points[m.triangles[i + k] as number] as Vec3));
  return out;
}
