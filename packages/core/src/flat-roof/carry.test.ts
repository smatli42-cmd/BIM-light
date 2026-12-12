import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { flatRoofType } from './recipe.ts';

const N = 'STAV-plocha-strecha P1 8';

function roof(f: Fixture): string {
  const [id] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: flatRoofType(f),
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: 3000,
  });
  return id!;
}
const drainsOf = (f: Fixture, slabId: string) =>
  Object.values(f.model.drains).filter((d) => d.hostId === slabId);
const near = (p: { x: number; y: number }, x: number, y: number) => {
  expect(p.x).toBeCloseTo(x, 6);
  expect(p.y).toBeCloseTo(y, 6);
};

describe(`${N}: vpusti jdou s deskou (kontrola rozdílu)`, () => {
  it(`${N}: kopie desky posunem dostane kopie vpustí – spád „k vpustem“ nezmizí`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
    const [c] = f.run('slab.move', { slabIds: [id], vector: vec(20000, 0), copy: true });
    expect(drainsOf(f, c!).map((d) => d.point)).toEqual([vec(26000, 4000)]);
    expect(drainsOf(f, id).map((d) => d.point)).toEqual([vec(6000, 4000)]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N}: otočení desky otočí vpusti i směr roviny; zrcadlená kopie má vlastní vpusti`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(3000, 4000)] });
    f.run('slab.setDrainage', { slabIds: [id], direction: 0 });
    f.run('selection.transform', { slabIds: [id], rotate: { center: vec(0, 0), angleDeg: 90 } });
    const [d] = drainsOf(f, id);
    near(d!.point, -4000, 3000);
    expect(getSlab(f.model, id).drainage?.direction).toBeCloseTo(90, 6);
    const [c] = f.run('selection.transform', {
      slabIds: [id],
      mirror: { a: vec(1000, 0), b: vec(1000, 1) },
      copy: true,
    });
    near(drainsOf(f, c!)[0]!.point, 6000, 3000);
    expect(drainsOf(f, id)).toHaveLength(1);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N}: zmenšený obrys nechá vpusť mimo desku – dotaz to hlásí`, () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(9000, 4000)] });
    const outline = [vec(0, 0), vec(6000, 0), vec(6000, 8000), vec(0, 8000)];
    f.run('slab.setOutline', { slabId: id, outline });
    const r = f.editor.query('slab.drainage', { slabId: id });
    expect(r.ok && (r.data as { problem: string }).problem).toBe('vpusť leží mimo desku');
  });
});

describe('STAV-plocha-strecha P3 8: dělicí čáry jdou s deskou (kontrola rozdílu)', () => {
  const lineOf = (f: Fixture, id: string) => getSlab(f.model, id).drainage?.lines?.[0];
  it('STAV-plocha-strecha P3 8: posun i kopie posunem posunou čáry; otočení je otočí', () => {
    const f = fixture();
    const id = roof(f);
    f.run('drain.place', { slabId: id, points: [vec(3000, 4000)] });
    f.run('slab.addDrainageLine', { slabId: id, kind: 'valley', a: vec(3000, 4000), b: vec(3000, 7000) });
    f.run('slab.move', { slabIds: [id], vector: vec(1000, 0) });
    expect(lineOf(f, id)).toMatchObject({ a: vec(4000, 4000), b: vec(4000, 7000) });
    const [c] = f.run('slab.move', { slabIds: [id], vector: vec(20000, 0), copy: true });
    expect(lineOf(f, c!)).toMatchObject({ a: vec(24000, 4000), b: vec(24000, 7000) });
    expect(lineOf(f, id)).toMatchObject({ a: vec(4000, 4000) });
    f.run('selection.transform', { slabIds: [id], rotate: { center: vec(0, 0), angleDeg: 90 } });
    near(lineOf(f, id)!.b, -7000, 4000);
  });
});
