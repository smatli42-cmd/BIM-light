import { describe, expect, it } from 'vitest';
import { dist, vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { connectionsOf, sidesFor } from '../../wall/queries.ts';

/** Napojení stěny: [vlastní místo, druhá stěna, místo na druhé]. */
const conns = (f: Fixture, id: string) =>
  connectionsOf(f.model, id).map((c) => {
    const s = sidesFor(c, id);
    return [s.own.at, s.other.wallId, s.other.at];
  });

const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  expect(dist(a, b)).toBeLessThan(1e-6);

/** Svislá stěna (líce x a x − 300) a vodorovná y = 0 (líce 0 a 300), která k ní dojde v T. */
function tee(f: Fixture) {
  const v = f.line(vec(5000, -2000), vec(5000, 2000));
  const h = f.line(vec(0, 0), vec(3000, 0));
  f.run('element.extend', { elementId: h, end: 'end' });
  expect(conns(f, h)).toEqual([['ATEND', v, 'ATPATH']]);
  return { v, h };
}

describe('pravidla-interakce / Prodloužit a oříznout: ořez u napojení T dá roh L', () => {
  it('přesah svislé stěny za vodorovnou zmizí a obě stěny se napojí v rohu (hlášení uživatele)', () => {
    const f = fixture();
    const { v, h } = tee(f);
    f.run('element.trim', { elementId: v, point: vec(4850, 1500) });
    near(f.wall(v).path.end, vec(5000, 0));
    near(f.wall(h).path.end, vec(5000, 0));
    expect(conns(f, v)).toEqual([['ATEND', h, 'ATEND']]);
    expect(conns(f, h)).toEqual([['ATEND', v, 'ATEND']]);
  });

  it('dotaz trimTarget i náhled ukážou roh: řez končí v rohu, ne na líci', () => {
    const f = fixture();
    const { v, h } = tee(f);
    expect(f.editor.query('element.trimTarget', { elementId: v, point: vec(4850, 1500) })).toEqual({
      ok: true,
      data: { mode: 'end', cuts: [{ point: { x: 5000, y: 0 }, targetId: h, corner: true }] },
    });
  });

  it('opačně: vodorovná přesahuje přes svislou, která na ni dochází v T – ořez dá roh L', () => {
    const f = fixture();
    const h = f.line(vec(0, 0), vec(6000, 0));
    const v = f.line(vec(3000, -2000), vec(3000, -1000));
    f.run('element.extend', { elementId: v, end: 'end' });
    f.run('element.trim', { elementId: h, point: vec(5000, 100) });
    near(f.wall(h).path.end, vec(3000, 0));
    near(f.wall(v).path.end, vec(3000, 0));
    expect(conns(f, h)).toEqual([['ATEND', v, 'ATEND']]);
  });

  it('ořez uprostřed mezi dvěma T dá dva rohy L', () => {
    const f = fixture();
    const h = f.line(vec(0, 0), vec(6000, 0));
    const v1 = f.line(vec(2000, -2000), vec(2000, -1000));
    const v2 = f.line(vec(4000, -2000), vec(4000, -1000));
    f.run('element.extend', { elementId: v1, end: 'end' });
    f.run('element.extend', { elementId: v2, end: 'end' });
    const [c] = f.run('element.trim', { elementId: h, point: vec(3000, 100) });
    const second = c as string;
    near(f.wall(h).path.end, vec(2000, 0));
    near(f.wall(second).path.start, vec(4000, 0));
    expect(conns(f, h)).toEqual([['ATEND', v1, 'ATEND']]);
    expect(conns(f, second)).toEqual([['ATSTART', v2, 'ATEND']]);
  });

  it('kříž X (žádný konec u řezu) dál dává T', () => {
    const f = fixture();
    const v = f.line(vec(3000, -2000), vec(3000, 2000));
    const h = f.line(vec(0, 0), vec(6000, 0), { autoCross: true });
    f.run('element.trim', { elementId: h, point: vec(5000, 10) });
    expect(conns(f, h)).toEqual([['ATEND', v, 'ATPATH']]);
  });
});
