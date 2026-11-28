import { describe, expect, it } from 'vitest';
import { vec, wallHeight } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { wallSolids } from './solids.ts';

/** Objem uzavřené sítě trojúhelníků (mm³) – věta o divergenci. */
function meshVolume(mesh: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = mesh.slice(i, i + 9) as number[];
    v += (ax! * (by! * cz! - bz! * cy!) - ay! * (bx! * cz! - bz! * cx!) + az! * (bx! * cy! - by! * cx!)) / 6;
  }
  return v;
}

describe('3D náhled / střechy S3: stěna připojená ke střeše má šikmý vršek', () => {
  it('střechy S3 / 3D: volná stěna napříč hřebenem – síť do spodního líce, objem = tloušťka × plocha štítu', () => {
    const f = fixture();
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(-300, -300), b: vec(10300, 6300) },
      shape: 'gable',
      slope: 40,
    });
    const id = f.line(vec(5000, 1000), vec(5000, 5000));
    f.run('wall.attachRoof', { wallIds: [id] });
    const h = wallHeight(f.model, f.wall(id));
    const solids = wallSolids(f.model, f.wall(id));
    const mesh = solids.flatMap((s) => s.mesh ?? []);
    expect(mesh.length).toBeGreaterThan(0);
    const zs = mesh.filter((_, i) => i % 3 === 2);
    expect(Math.max(...zs)).toBeCloseTo(h.top, 3);
    // Profil: z hřebene klesá k oběma koncům o 2000 × tg 40°.
    const tan = Math.tan((40 * Math.PI) / 180);
    const area = 4000 * h.top - 4e6 * tan;
    expect(Math.abs(meshVolume(mesh))).toBeCloseTo(300 * area, -4);
  });
});
