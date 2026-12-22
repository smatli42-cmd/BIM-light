// Nález 19-2: kopie střechy vikýře je samostatná střecha, ne další díl téhož vikýře.
import { describe, expect, it } from 'vitest';
import { dormerPart } from '../dormer/generate.ts';
import { fixture } from '../testing/fixture.ts';
import type { Roof } from './types.ts';

const P = 'fronta 19-2 / kopie střechy vikýře';

function setup() {
  const f = fixture();
  const roofId = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.roofTypes)[0]!.id,
    rect: { a: { x: 0, y: 0 }, b: { x: 16000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  })[0]!;
  const id = f.run('dormer.create', { roofId, edge: 0, along: 4000, eaveDistance: 600 })[0]!;
  const own = () => dormerPart(f.model, f.model.dormers[id]!, 'roof') as Roof;
  const roof = (x: string) => f.model.elements[x] as Roof;
  return { f, roofId, id, own, roof };
}

describe(P, () => {
  for (const [name, cmd, params] of [
    ['roof.move s kopií', 'roof.move', { copy: true }],
    ['selection.copy', 'selection.copy', {}],
  ] as const)
    it(`${P}: ${name} – kopie nad touž rovinou zůstane napojená a není dílem vikýře`, () => {
      const { f, roofId, id, own, roof } = setup();
      const copyId = f.run(cmd, { roofIds: [own().id], vector: { x: 6000, y: 0 }, ...params })[0]!;
      expect(roof(copyId).generator).toBeUndefined();
      expect(roof(copyId).joinRoof).toEqual(own().joinRoof);
      // Vikýř se dál přepočítá sám, kopie stojí.
      const was = roof(copyId).outline;
      f.run('dormer.update', { dormerId: id, along: 4500 });
      expect(roof(copyId).outline).toEqual(was);
      f.run('dormer.delete', { dormerIds: [id] });
      expect(roof(copyId)?.joinRoof?.roofId).toBe(roofId);
    });

  it(`${P}: kopie mimo hlavní střechu napojení nemá`, () => {
    const { f, own, roof } = setup();
    const copyId = f.run('roof.move', { roofIds: [own().id], vector: { x: 0, y: -20000 }, copy: true })[0]!;
    expect(roof(copyId).joinRoof).toBeUndefined();
  });

  it(`${P}: s hlavní střechou zároveň – kopie se napojí na její kopii`, () => {
    const { f, roofId, own, roof } = setup();
    const ids = f.run('selection.copy', { roofIds: [roofId, own().id], vector: { x: 0, y: 20000 } });
    const copies = ids.map(roof).filter((r) => r?.category === 'roof');
    const main = copies.find((r) => !r.joinRoof)!;
    expect(copies.find((r) => r.joinRoof)?.joinRoof).toEqual({ ...own().joinRoof, roofId: main.id });
  });

  it(`${P}: zrcadlená dvojice – napojení míří na tutéž rovinu v opačném pořadí hran`, () => {
    const { f, roofId, own, roof } = setup();
    const at = { x: 20000, y: 0 };
    const ids = f.run('selection.transform', {
      roofIds: [roofId, own().id],
      mirror: { a: at, b: { x: 20000, y: 1000 } },
      copy: true,
    });
    const copies = ids.map(roof).filter((r) => r?.category === 'roof');
    const join = copies.find((r) => r.joinRoof)!.joinRoof!;
    const main = roof(join.roofId);
    const mid = (r: Roof, i: number) => {
      const [a, b] = [r.outline[i]!, r.outline[(i + 1) % r.outline.length]!];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const was = mid(roof(roofId), own().joinRoof!.plane);
    const now = mid(main, join.plane);
    expect(now.x).toBeCloseTo(40000 - was.x, 3);
    expect(now.y).toBeCloseTo(was.y, 3);
  });
});
