import { describe, expect, it } from 'vitest';
import { vec, wallHeight } from '@bim-light/core';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { elementEdges, maskSegments } from './element-edges.ts';
import { wallSolids } from '@bim-light/core/solids-3d';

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

  it('fronta-nalezu-2 / DP-15: štít s oknem nemá u okapu schodovité hrany na styku rovné a šikmé části', () => {
    const f = fixture();
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(-300, -300), b: vec(10300, 6300) },
      shape: 'gable',
      slope: 40,
    });
    const id = f.line(vec(5000, 150), vec(5000, 5850));
    f.run('wall.attachRoof', { wallIds: [id] });
    f.run('opening.create', { wallId: id, offset: 2350, width: 1000, height: 1000, sill: 900 });
    const solids = wallSolids(f.model, f.wall(id));
    const masks = solids.flatMap((s) => (s.edgeMask ? [s.edgeMask] : []));
    const segs = maskSegments(elementEdges(solids.flatMap((s) => s.slabs)), masks);
    // Vodorovná hrana přes celou tloušťku (300 mm) smí být jen u paty stěny a v parapetu okna (nadpraží je níž než šikmina, kreslí ho ostění).
    const across: string[] = [];
    for (let i = 0; i < segs.length; i += 6) {
      const [x0, y0, z0, x1, y1] = segs.slice(i, i + 5).map(Math.round) as [
        number,
        number,
        number,
        number,
        number,
      ];
      if (Math.abs(x1 - x0) > 250 && y0 === y1) across.push(`y ${y0} z ${z0}`);
    }
    expect([...new Set(across)].sort()).toEqual(['y 150 z 0', 'y 2500 z 900', 'y 3500 z 900', 'y 5850 z 0']);
  });
});
