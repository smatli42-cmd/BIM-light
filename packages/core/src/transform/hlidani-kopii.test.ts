// Kopie a posun smíšeného výběru (revize 30. 12. 2026, schválné chyby ve výpočtu): prvek na stěně se posune správným
// směrem, značka drží natočení a střecha jde i o výšku.
import { describe, expect, it } from 'vitest';
import { bbox, electroFixture, primitivesOf, T as type } from '../electro/test-helpers.ts';
import { vec } from '../geometry/index.ts';
import { leafMembers } from '../group/members.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';

const T = 'skupiny-rozbor 13 / kopie a posun';

describe(T, () => {
  it.each([
    ['zleva doprava', vec(0, 0), vec(6000, 0), 700],
    ['zprava doleva', vec(6000, 0), vec(0, 0), -700],
  ] as const)(`${T}: zásuvka na stěně kreslené %s jde za kurzorem`, (_name, a, b, along) => {
    const f = fixture();
    const wallId = f.line(a, b, { referenceLine: 'axis' });
    const [id = ''] = f.run('electro.create', { typeId: type('socket'), wallId, offset: 2500, side: 'ref' });
    const offset = (e: string) => {
      const h = f.model.electroElements[e]!.host;
      return h.kind === 'wall' ? h.offset : NaN;
    };
    f.run('selection.move', { electroIds: [id], vector: vec(700, 0) });
    expect(offset(id)).toBeCloseTo(2500 + along, 6);
    const [copy = ''] = f.run('selection.copy', { electroIds: [id], vector: vec(700, 0) });
    expect(offset(copy)).toBeCloseTo(2500 + 2 * along, 6);
    expect(offset(id)).toBeCloseTo(2500 + along, 6);
  });

  it(`${T}: natočená značka se otočí kolem bodu na líci`, () => {
    const f = electroFixture();
    const make = (rotation: number) =>
      f.run('electro.create', {
        ...{ typeId: type('socket'), wallId: f.wallId, offset: 3000, side: 'ref' },
        ...(rotation && { symbol: { rotation } }),
      })[0] ?? '';
    const middle = (rotation: number) => {
      const b = bbox(primitivesOf(f, make(rotation)));
      return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] as const;
    };
    // Bod na líci je (3 000, −150); značka z něj ční do místnosti, po otočení o 90° proti směru hodin vpravo.
    const [x, y] = middle(0);
    const out = -150 - y;
    expect([x, out > 50]).toEqual([expect.closeTo(3000, 3), true]);
    expect(middle(90)).toEqual([expect.closeTo(3000 + out, 3), expect.closeTo(-150, 3)]);
    expect(middle(-90)).toEqual([expect.closeTo(3000 - out, 3), expect.closeTo(-150, 3)]);
  });

  it(`${T}: kopie střechy o výšku má okap o tolik výš, posun také`, () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 35, refOffset: 3000 },
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
    });
    const z = (id: string) => (f.model.elements[id] as Roof).refOffset;
    const [copy = ''] = f.run('selection.copy', { roofIds: [roofId], vector: { x: 0, y: 9000, z: 450 } });
    expect([z(roofId), z(copy)]).toEqual([3000, 3450]);
    const [mirrored = ''] = f.run('selection.transform', {
      ...{ roofIds: [roofId], copy: true },
      mirror: { a: vec(10000, 0), b: vec(10000, 1000) },
    });
    expect(z(mirrored)).toBe(3000);
  });

  it(`${T}: zrcadlená instance skupiny o výšku výš má střechu výš i po změně v první instanci`, () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 35, refOffset: 3000 },
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
    });
    const [group = ''] = f.run('group.create', { memberIds: [roofId], name: 'Střecha' });
    const [twin = ''] = f.run('group.copy', { groupId: group, vector: { x: 0, y: 9000 } });
    f.run('group.transform', { groupIds: [twin], mirror: { a: vec(10000, 0), b: vec(10000, 1000) } });
    f.run('group.setOffset', { groupId: twin, z: 450 });
    const roofs = () =>
      [group, twin].flatMap((g) => leafMembers(f.model, g).map((id) => f.model.elements[id] as Roof));
    expect(roofs().map((r) => r.refOffset)).toEqual([3000, 3450]);
    f.run('roof.update', { roofIds: [roofId], refOffset: 3200 });
    expect(roofs().map((r) => r.refOffset)).toEqual([3200, 3650]);
  });
});
