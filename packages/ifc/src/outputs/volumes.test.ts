// Výkazy proti geometrii (docs/revize/2026-12-29-vystupy.md): krátká verze pro CI, celé ukázky `node tools/kontrola-vystupu.mjs`.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds, wallQuantities } from '@bim-light/core';
import { fixture } from '../../../core/src/testing/fixture.ts';
import { ifcReader } from '../testing.ts';
import { volumeProblems, type Reader } from './volumes.ts';

let read: Reader;
beforeAll(async () => {
  read = await ifcReader();
});

const SAMPLES = ['dum', 'vikyr', 'napojeni-sten', 'strecha-podlazi', 'steny-pasy'];

describe('základy 8: výkaz se rovná geometrii', () => {
  it.each(SAMPLES)('základy 8: objem stěn, desek a trámů ve výkazu = IFC = 3D – %s', (key) => {
    const s = findSample(key);
    if (!s) throw new Error(`chybí ukázka ${key}`);
    expect(volumeProblems(buildSample(s, sequentialIds()), read)).toEqual([]);
  });

  it('STAV-napojeni: nad korunou nižší stěny jde vyšší stěna celou délkou i ve výkazu a v IFC', () => {
    const f = fixture();
    const low = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const connections = [{ end: 'start', wallId: low, at: 'ATPATH' }];
    const typeId = f.type('Příčka 125');
    const make = (y: number) => f.line({ x: 2000, y: 0 }, { x: 2000, y }, { typeId, connections });
    // Příčka jde na tu stranu, kde má zeď tloušťku: končí na jejím líci 300 mm od osy kreslení.
    const id = [make(3000), make(-3000)].find((x) => wallQuantities(f.model, f.wall(x), 0).length < 2.9);
    if (!id) throw new Error('příčka se na zeď nenapojila');
    f.run('wall.setHeight', { wallIds: [low], height: { baseOffset: 0, top: { kind: 'height', value: 2000 } } }); // prettier-ignore
    const volume = 0.125 * (2.7 * 2 + 3 * 1);
    expect(wallQuantities(f.model, f.wall(id), 0).volume).toBeCloseTo(volume, 4);
    expect(volumeProblems(f.model, read)).toEqual([]);
  });
});
