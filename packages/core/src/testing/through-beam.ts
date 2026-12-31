// Dům se sedlovou střechou a zdí připojenou ke střeše napříč hřebenem; skrz zeď vede vaznice pod hřebenem.
// Vymyšlená scéna k nálezu z praxe 31. 12. 2026 (otvor ve zdi jen v průřezu trámu).
import { vec } from '../geometry/index.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import { fixture } from './fixture.ts';

/** Vaznice 180 × 240 ve výšce 3 400, její osa napříč domem, a tloušťka zdi (osa x = 5 000). */
export const THROUGH = { width: 180, height: 240, bottom: 3400, y: 4000, thick: 300 } as const;

export function throughBeam(beam: boolean) {
  const f = fixture();
  const wallId = f.line(vec(5000, 0), vec(5000, 8000), { referenceLine: 'axis' });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: 2600 },
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
  });
  f.run('wall.attachRoof', { wallIds: [wallId], roofId });
  const { width, height, bottom, y } = THROUGH;
  const [typeId = ''] = f.run('beamType.create', { name: 'Vaznice 180/240', width, height });
  const [beamId] = beam
    ? f.run('beam.create', {
        ...{ storeyId: f.storeyId, role: 'purlin', typeId, vAlign: 'bottom' },
        ...{ start: vec3(1000, y, bottom), end: vec3(9000, y, bottom) },
      })
    : [];
  return { f, wallId, roofId, beamId, ceilingType: CEILING_TYPE_ID };
}

const vec3 = (x: number, y: number, z: number) => ({ x, y, z });
