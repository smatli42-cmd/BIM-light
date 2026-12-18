// Scéna jednotný předmět J1 (navrh-jednotny-predmet J1, akceptační list docs/STAV-predmet.md): mikrovlnka na
// pracovní desce, digestoř pod horní skříňkou, tiskárna na stole – všechny s uložením na ploše.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import { faceOf } from '../item/mount-types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-jednotny-predmet J1: scéna předmět', () => {
  it('navrh-jednotny-predmet J1: mikrovlnka na desce, digestoř pod skříňkou, tiskárna na stole', () => {
    const m = buildSample(findSample('predmet')!, sequentialIds());
    const by = (t: string) =>
      Object.values(m.items).find((i) => m.itemTypes[i.typeId]?.source.template === t)!;
    const [w] = Object.values(m.worktops);
    const mw = by('microwave');
    expect(faceOf(mw)).toMatchObject({ host: { worktop: w!.id }, side: 'top' });
    expect(mw.elevation).toBeCloseTo(worktopGeometry(m, w!)!.z1, 3);
    const hood = by('hood');
    expect(faceOf(hood)?.side).toBe('bottom');
    expect(hood.elevation + itemShape(m, hood)!.height).toBeCloseTo(1500, 3);
    const pr = by('printer');
    expect(faceOf(pr)?.host).toMatchObject({ board: [expect.any(String), expect.any(String)] });
    expect(pr.elevation).toBeCloseTo(750, 3);
  });
});
