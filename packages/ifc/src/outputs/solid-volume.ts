// Nezávislé měření těles pro kontrolu výkazů: objem a plochy přímo z trojúhelníků a pásů 3D modelu, žádná funkce
// výkazu ani jádra (jen vlastní vzorec), aby chyba ve výkazu nemohla vyjít stejně i tady.
import type { Solid } from '@bim-light/core/solids-3d';

type P3 = readonly [number, number, number];

/** Trojúhelníky sítě [x, y, z, …]. */
export const trianglesOf = (mesh: readonly number[]): [P3, P3, P3][] => {
  const at = (i: number): P3 => [mesh[i] as number, mesh[i + 1] as number, mesh[i + 2] as number];
  const out: [P3, P3, P3][] = [];
  for (let i = 0; i + 8 < mesh.length; i += 9) out.push([at(i), at(i + 3), at(i + 6)]);
  return out;
};

/** Objem (mm³) uzavřené sítě: součet čtyřstěnů k prvnímu bodu. */
export function meshVolume(mesh: readonly number[]): number {
  const tris = trianglesOf(mesh);
  const o = tris[0]?.[0] ?? [0, 0, 0];
  let v = 0;
  for (const t of tris) {
    const [a, b, c] = t.map((p) => p.map((x, i) => x - (o[i] as number))) as unknown as [P3, P3, P3];
    v +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6;
}

/** Plocha prstence (mm²) bez znaménka. */
export function ringArea(ring: readonly (readonly number[])[]): number {
  const at = (i: number) => (ring[i % ring.length] ?? []) as readonly [number, number];
  const [ox, oy] = at(0);
  const s = ring.reduce((sum, _, i) => {
    const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
    return sum + (x0 - ox) * (y1 - oy) - (x1 - ox) * (y0 - oy);
  }, 0);
  return Math.abs(s) / 2;
}

/** Objem (mm³) těles 3D okna. */
export const solidsVolume = (solids: readonly Solid[]): number =>
  solids.reduce(
    (sum, s) =>
      sum +
      (s.mesh ? meshVolume(s.mesh) : 0) +
      s.slabs.reduce(
        (v, b) =>
          v +
          (b.z1 - b.z0) *
            b.shape.reduce(
              (a, poly) => a + poly.reduce((r, ring, i) => r + (i ? -1 : 1) * ringArea(ring), 0),
              0,
            ),
        0,
      ),
    0,
  );
