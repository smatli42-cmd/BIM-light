// Revize 2026-12-24 (RD-11): otočená a zrcadlená kopie předmětu má vlastní číslo jako kopie posunutá.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const P = 'revize 2026-12-24 / RD-11';

describe(`${P}: označení kopie`, () => {
  it.each([
    ['posunutá', 'selection.copy', { vectors: [{ x: 0, y: 3000 }] }],
    ['zrcadlená', 'selection.transform', { mirror: { a: vec(0, 0), b: vec(1000, 0) }, copy: true }],
    ['otočená', 'selection.transform', { rotate: { center: vec(0, 0), angleDeg: 90 }, copy: true }],
  ])(`${P}: %s kopie židle dostane nové číslo (N02)`, (_n, name, params) => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(2000, 2000) });
    f.run(name, { itemIds: [id], ...params });
    const marks = Object.values(f.model.items).map((x) => x.mark);
    expect(marks.sort()).toEqual(['N01', 'N02']);
  });
});
