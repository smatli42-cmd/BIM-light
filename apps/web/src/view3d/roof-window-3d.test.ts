import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { roofWindow3DClick } from './roof-window-3d.ts';
import { TOOLS_3D } from './tool-3d.ts';

const N = 'navrh-stresni-okna 3.6 (vkládání ve 3D)';

describe(N, () => {
  it(`${N}: nástroj Střešní okno jde ve 3D; klik do střechy vloží okno, klik mimo střechu ne`, () => {
    expect(TOOLS_3D.has('roofWindow')).toBe(true);
    const s = new Session(buildSample(findSample('stresni-okna') as Sample, sequentialIds()));
    const roofId = Object.values(s.model.elements).find((e) => e.category === 'roof')?.id as string;
    const count = () => Object.keys(s.model.slabOpenings).length;
    const before = count();
    roofWindow3DClick(s, [{ id: 'nic', point: { x: 1000, y: 1500, z: 0 }, normal: null }]);
    expect(count()).toBe(before);
    roofWindow3DClick(s, [{ id: roofId, point: { x: 1000, y: 1500, z: 2300 }, normal: null }]);
    expect(count()).toBe(before + 1);
  });
});
