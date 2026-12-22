// Síť pro 3D zobrazení (navrh-3d-tvary 5.3): trojúhelníky s normálami v každém rohu. Plochy, které spolu svírají
// menší úhel než `CREASE_DEG`, mají u společného vrcholu společnou normálu (oblý povrch), ostrá hrana zůstane
// ostrá. Normály se počítají jednou na síť – sto stejných kusů je jen natočí.
import type { Vec3 } from '../covering/frame.ts';
import { flippedTriangles } from './transform.ts';
import { at, type TriMesh } from './types.ts';

/** Ostřejší zlom než tento úhel (°) je hrana (jako u obrysů – window/solid-geom.ts). */
export const CREASE_DEG = 25;
const CREASE = Math.cos((CREASE_DEG * Math.PI) / 180);

export interface MeshBuffers {
  /** Rohy trojúhelníků [x, y, z, …] po devíti číslech na trojúhelník. */
  readonly positions: readonly number[];
  /** Normála každého rohu (jednotková). */
  readonly normals: readonly number[];
  /** Vyznačené hrany jako úsečky [x, y, z, x, y, z, …]. */
  readonly edges: readonly number[];
}

const NORMALS = new WeakMap<TriMesh, readonly Vec3[]>();

/** Normála trojúhelníku s délkou = dvojnásobek plochy (váha při průměrování). */
function faceNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
  return { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Úhel trojúhelníku ve vrcholu a (váha normály – dělení plochy na trojúhelníky pak nerozhoduje). */
function angleAt(a: Vec3, b: Vec3, c: Vec3): number {
  const u = unit({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
  const v = unit({ x: c.x - a.x, y: c.y - a.y, z: c.z - a.z });
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
}

/** Normály rohů sítě (v pořadí `triangles`). */
export function cornerNormals(m: TriMesh): readonly Vec3[] {
  const old = NORMALS.get(m);
  if (old) return old;
  const around = m.points.map((): { n: Vec3; w: number }[] => []);
  const faces: Vec3[] = [];
  for (let i = 0; i + 2 < m.triangles.length; i += 3) {
    const t = [0, 1, 2].map((k) => at(m.triangles, i + k));
    const p = t.map((k) => at(m.points, k));
    const n = unit(faceNormal(at(p, 0), at(p, 1), at(p, 2)));
    faces.push(n);
    t.forEach((v, k) =>
      at(around, v).push({ n, w: angleAt(at(p, k), at(p, (k + 1) % 3), at(p, (k + 2) % 3)) }),
    );
  }
  const out = m.triangles.map((v, i) => {
    const own = at(faces, Math.floor(i / 3));
    const s = { x: 0, y: 0, z: 0 };
    for (const { n, w } of at(around, v))
      if (dot(n, own) >= CREASE) {
        s.x += n.x * w;
        s.y += n.y * w;
        s.z += n.z * w;
      }
    return Math.hypot(s.x, s.y, s.z) < 1e-9 ? own : unit(s);
  });
  NORMALS.set(m, out);
  return out;
}

/** Umístění sítě v modelu: převod bodu a směru; `mirror` = zrcadlený kus, `key` = totéž místo (mezipaměť). */
export interface MeshPlacement {
  readonly key: string;
  readonly point: (p: Vec3) => Vec3;
  readonly dir: (v: Vec3) => Vec3;
  readonly mirror: boolean;
}

/** Trojúhelníky s normálami a vyznačené hrany umístěné sítě. */
export function meshBuffers(m: TriMesh, place: MeshPlacement): MeshBuffers {
  const pts = m.points.map(place.point);
  const local = cornerNormals(m);
  const tris = place.mirror ? flippedTriangles(m.triangles) : m.triangles;
  const positions: number[] = [];
  const normals: number[] = [];
  tris.forEach((v, i) => {
    const p = at(pts, v);
    // Zrcadlená síť má v trojici prohozené poslední dva rohy – normála jde s rohem.
    const k = place.mirror && i % 3 ? (i % 3 === 1 ? i + 1 : i - 1) : i;
    const n = place.dir(at(local, k));
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
  });
  const edges = m.edges.flatMap((l) =>
    l.slice(1).flatMap((v, i) => {
      const [p, q] = [at(pts, at(l, i)), at(pts, v)];
      return [p.x, p.y, p.z, q.x, q.y, q.z];
    }),
  );
  return { positions, normals, edges };
}
