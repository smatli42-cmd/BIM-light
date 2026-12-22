// Napojení knihovny manifold-3d (Apache-2.0) na rozhraní SolidKernel. Jádro knihovnu nenačítá: načtený modul dostane
// od aplikace, mostu nebo testu – tady jsou jen tvary funkcí, které používá.
import type { KernelMesh, KernelResult, SolidKernel } from './kernel.ts';
import { at } from './types.ts';

interface MeshData {
  readonly vertProperties: Float64Array;
  readonly triVerts: Uint32Array;
  readonly mergeFromVert?: Uint32Array;
  readonly mergeToVert?: Uint32Array;
  readonly runIndex: Uint32Array;
  readonly runOriginalID: Uint32Array;
}
interface Solid {
  delete(): void;
  getMesh64(): MeshData;
}
export interface ManifoldModule {
  readonly Mesh64: new (o: {
    numProp: number;
    vertProperties: Float64Array;
    triVerts: Uint32Array;
    faceID: Uint32Array;
    runIndex: Uint32Array;
    runOriginalID: Uint32Array;
  }) => object;
  readonly Manifold: {
    new (mesh: never): Solid;
    reserveIDs(count: number): number;
    union(list: readonly never[]): Solid;
    difference(list: readonly never[]): Solid;
  };
}

/** Body, které má knihovna zvlášť pro každý vstup, zpátky na společné. */
function mergedTriangles(m: MeshData): Uint32Array {
  const [from, to] = [m.mergeFromVert ?? new Uint32Array(), m.mergeToVert ?? new Uint32Array()];
  const map = new Uint32Array(m.vertProperties.length / 3).map((_, i) => i);
  from.forEach((v, i) => (map[v] = at(to, i)));
  return m.triVerts.map((v) => at(map, v));
}

function resultOf(m: MeshData, first: number): KernelResult {
  const source = new Uint32Array(m.triVerts.length / 3);
  m.runOriginalID.forEach((id, r) =>
    source.fill(id - first, at(m.runIndex, r) / 3, at(m.runIndex, r + 1) / 3),
  );
  return { points: m.vertProperties, triangles: mergedTriangles(m), source };
}

export function manifoldKernel({ Manifold, Mesh64 }: ManifoldModule): SolidKernel {
  return {
    subtract(adds, subs) {
      const first = Manifold.reserveIDs(adds.length + subs.length);
      // Paměť knihovny se neuklízí sama – vše, co vznikne, se na konci uvolní.
      const made: Solid[] = [];
      const keep = (s: Solid) => {
        made.push(s);
        return s as never;
      };
      const solid = (m: KernelMesh, i: number) =>
        keep(
          new Manifold(
            new Mesh64({
              ...{ numProp: 3, vertProperties: m.points, triVerts: m.triangles, faceID: m.faces },
              runIndex: Uint32Array.of(0, m.triangles.length),
              runOriginalID: Uint32Array.of(first + i),
            }) as never,
          ),
        );
      try {
        const body = keep(Manifold.union(adds.map(solid)));
        const holes = subs.map((m, i) => solid(m, adds.length + i));
        const out = keep(Manifold.difference([body, ...holes])) as Solid;
        return resultOf(out.getMesh64(), first);
      } finally {
        for (const s of made) s.delete();
      }
    },
  };
}
