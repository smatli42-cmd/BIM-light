// Scéna čalounění (docs/STAV-calouneni.md 10): všech šest vzorů, bez kolizí a chyb, trojúhelníky v mezích.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { WINGED_BACK } from '../item-template/example-upholstery-shape.ts';
import { UPHOLSTERY_LIBRARY } from '../item-template/example-upholstery.ts';
import { MAX_TRIANGLES, type TriMesh } from '../mesh/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'STAV-calouneni';

describe(`${P}: ukázková scéna`, () => {
  it(`${P} 10: šest vzorů a vlastní tvar na dílcích, nic nenaráží a data jsou v pořádku`, () => {
    const m = buildSample(findSample('calouneni')!, sequentialIds());
    const all = Object.values(m.cabinets).flatMap((c) => cabinetCustomParts(m, c));
    const used = new Set(all.map((p) => p.type.name));
    expect(used).toEqual(new Set([...Object.values(UPHOLSTERY_LIBRARY), WINGED_BACK].map((d) => d.name)));
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
    expect(checkIntegrity(m)).toEqual([]);
    // Každý kus je pod limitem a stejná pole mají jednu síť.
    const solids = Object.values(m.cabinets)
      .flatMap((c) => cabinetSolids(m, c))
      .filter((x) => x.mesh);
    const meshes = new Set<TriMesh>(solids.map((x) => x.mesh!.local));
    expect(meshes.size).toBeLessThan(solids.length);
    const triangles = new Map<string, number>();
    for (const c of Object.values(m.cabinets))
      for (const x of cabinetSolids(m, c))
        if (x.mesh) {
          const key = `${c.mark} ${x.boardId}`;
          triangles.set(key, (triangles.get(key) ?? 0) + x.mesh.local.triangles.length / 3);
        }
    // Opěrák s křídly je z hranolů, síť nemá.
    expect(triangles.size).toBe(all.length - 1);
    for (const [key, n] of triangles) expect(n, key).toBeLessThanOrEqual(MAX_TRIANGLES);
  });
});
