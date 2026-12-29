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

type Placed = WeakMap<TriMesh, Map<string, TriMesh>>;

/**
 * Kolik bodů sítí drží jedna polovina paměti; drží se nejvýš dvě (zařízená ukázka má v jednom modelu do 32 000 bodů).
 * Tělesa typu žijí s typem, kdežto polohy s každým posunem stěny přibývají a s nimi i jejich průměty (výkres koupelny
 * asi 1,5 MB na krok).
 */
const LIMIT = 100_000;

let young: Placed = new WeakMap();
let old: Placed = new WeakMap();
let held = 0;

/** Uloží síť; plná mladší polovina se stane starší a dosavadní starší vypadne (nejdéle nepoužité polohy). */
function keep(local: TriMesh, key: string, m: TriMesh): TriMesh {
  if (held > LIMIT) {
    old = young;
    young = new WeakMap();
    held = 0;
  }
  const byPlace = young.get(local) ?? new Map<string, TriMesh>();
  young.set(local, byPlace);
  byPlace.set(key, m);
  held += m.points.length;
  return m;
}

/** Síť v modelu; stejné místo = stejný objekt (řez, pohled a přichytávání ji nepočítají znovu). */
export function placedMesh(local: TriMesh, place: MeshPlacement): TriMesh {
  const hit = young.get(local)?.get(place.key);
  if (hit) return hit;
  const before = old.get(local)?.get(place.key);
  return keep(local, place.key, before ?? mapMesh(local, place.point, place.mirror));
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
