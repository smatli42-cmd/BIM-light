// Scéna jednotný předmět J1 (navrh-jednotny-predmet J1, akceptační list docs/STAV-predmet.md): mikrovlnka na
// pracovní desce, digestoř pod horní skříňkou, tiskárna na stole – všechny s uložením na ploše.
import { builtinOf } from '../item/template-for.ts';
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import { faceOf } from '../item/mount-types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-jednotny-predmet J1: scéna předmět', () => {
  it('navrh-jednotny-predmet J1: mikrovlnka na desce, digestoř pod skříňkou, tiskárna na stole', () => {
    const m = buildSample(findSample('predmet')!, sequentialIds());
    const by = (t: string) =>
      Object.values(m.items).find((i) => builtinOf(m.itemTypes[i.typeId]?.source) === t)!;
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

  it('navrh-jednotny-predmet J2: dřez a varná deska na desce s výřezem; posun skříňky pod dřezem ho posune', () => {
    const newId = sequentialIds();
    const m = buildSample(findSample('predmet')!, newId);
    const by = (t: string) =>
      Object.values(m.items).find((i) => builtinOf(m.itemTypes[i.typeId]?.source) === t)!;
    const [w] = Object.values(m.worktops);
    const [sink, hob] = [by('sink'), by('hob')];
    expect(faceOf(sink)?.host).toMatchObject({ worktop: w!.id });
    expect(faceOf(hob)?.host).toMatchObject({ worktop: w!.id });
    expect(w!.cutouts?.map((c) => c.source).sort()).toEqual([sink.id, hob.id].sort());
    // Jako uživatel: posun levé skříňky (pod dřezem) od stěny – dřez i jeho výřez jdou s ní, varná deska stojí.
    const e = new Editor(m, { registry: createCoreRegistry(), newId });
    const cut = (id: string) => e.model.worktops[w!.id]!.cutouts!.find((c) => c.source === id)!;
    const [s0, h0] = [cut(sink.id), cut(hob.id)];
    const left = faceOf(sink)!.host;
    const cab = 'worktop' in left ? left.cabinet! : '';
    expect(e.execute('selection.move', { cabinetIds: [cab], vector: { x: -150, y: 0, z: 0 } }).ok).toBe(true);
    expect(cut(sink.id).x).toBeCloseTo(s0.x - 150, 3);
    expect(cut(hob.id)).toEqual(h0);
  });
});
