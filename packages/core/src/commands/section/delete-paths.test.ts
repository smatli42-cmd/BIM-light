// Fronta 06-2 a 06-3: co zaniká s řezem (oběma cestami mazání) a s prvkem, na kterém visí kóta v řezu.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

function scene(f: Fixture) {
  const wall = f.line(vec(0, 0), vec(6000, 0));
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const rect = { a: vec(0, -2000), b: vec(6000, 2000) };
  const [slab] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 3000 });
  const [sec] = f.run('section.create', { start: vec(3000, -3000), end: vec(3000, 3000) });
  const storey = { kind: 'storey', storeyId: f.storeyId };
  const dim = (params: Record<string, unknown>) => f.run('sectionDim.create', { sectionId: sec, ...params });
  dim({ a: storey, b: { kind: 'edge', elementId: slab, edge: 'top' }, offset: -500 });
  dim({
    a: { kind: 'side', elementId: wall, side: 'left' },
    b: { kind: 'side', elementId: wall, side: 'right' },
    offset: 3500,
  });
  f.run('levelDim.create', { sectionId: sec, ref: storey, at: 0 });
  return { wall, slab: slab as string, sec: sec as string };
}
const dims = (f: Fixture) => Object.keys(f.model.sectionDims).length;

describe('základ 7 / fronta 06-2, 06-3: mazání a kóty v řezu', () => {
  it('základ 7 / fronta 06-2: selection.delete smaže řez se stejnými kótami jako section.delete', () => {
    const results = ['section.delete', 'selection.delete'].map((cmd) => {
      const f = fixture();
      const { sec } = scene(f);
      f.run(cmd, cmd === 'section.delete' ? { sectionId: sec } : { sectionIds: [sec] });
      return [Number(sec in f.model.sections), Object.keys(f.model.levelDims).length, dims(f)];
    });
    expect(results).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
  });

  it('základ 7 / fronta 06-3: smazaná stěna a deska vezmou své délkové kóty v řezu', () => {
    const f = fixture();
    const { wall, slab } = scene(f);
    f.run('selection.delete', { wallIds: [wall] });
    expect(dims(f)).toBe(1);
    f.run('selection.delete', { slabIds: [slab] });
    expect(dims(f)).toBe(0);
  });
});
