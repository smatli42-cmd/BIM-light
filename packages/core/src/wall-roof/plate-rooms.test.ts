// Zeď pod pozednicí po vrstvách nemění nic uvnitř domu (docs/navrh-podkrovi-detaily.md 1): místnost, strop napojený na
// střechu ani kaslík na trám.
import { describe, expect, it } from 'vitest';
import { boxMeasure } from '../beam-box/quantities.ts';
import { solvedBoxes } from '../beam-box/solve.ts';
import { vec } from '../geometry/index.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import { fixture } from '../testing/fixture.ts';
import { roofPlateStrips } from './plate-zone.ts';

const near = (x: unknown): unknown =>
  JSON.parse(JSON.stringify(x, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));

describe('navrh-podkrovi-detaily 1 / vnitřek domu', () => {
  it('místnost, světlá výška, podhledy a kaslík jsou stejné jako u zdi celé ke sklonu', () => {
    const f = fixture();
    const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 1200 } };
    const wallIds = f.run('wall.chain', {
      ...{ storeyId: f.storeyId, typeId: f.type('Obvodová zateplená 465'), closed: true, height },
      points: [vec(0, 0), vec(0, 8000), vec(7000, 8000), vec(7000, 0)],
    });
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')?.id },
      rect: { a: vec(-315, -315), b: vec(7315, 8315) },
      ...{ shape: 'gable', slope: 30, overhang: 600, refOffset: 1200 },
    });
    f.run('wall.attachRoof', { wallIds, roofId });
    f.run('roofFrame.create', { roofId, collarHeight: 2600 });
    const [slabId = ''] = f.run('slab.create', {
      ...{ storeyId: f.storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', topOffset: 2600 },
      rect: { a: vec(2500, 0), b: vec(4500, 8000) },
    });
    f.run('slab.joinRoof', { slabId, roofId });
    const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(3000, 4000) });
    const [typeId = ''] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
    const [beam = ''] = f.run('beam.create', {
      ...{ storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
      ...{ start: { x: 3500, y: -150, z: 2250 }, end: { x: 3500, y: 8150, z: 2250 } },
    });
    f.run('beamBox.create', { beamIds: [beam] });
    const ask = (name: string, input: object) => {
      const r = f.editor.query(name, input);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
      return r;
    };
    const inside = () =>
      near([
        ask('room.list', {}),
        ask('room.clearHeight', { roomId }),
        ask('ceiling.quantities', {}),
        solvedBoxes(f.model).map((b) => [b.bottom, b.width, boxMeasure(b)]),
      ]);
    const roof = () => f.model.elements[roofId] as never;
    const now = inside();
    expect(roofPlateStrips(f.model, roof())).toHaveLength(2);
    expect(JSON.stringify(now)).toMatch(/Kaslík na trám/);
    f.run('wall.setPlateDetail', { wallIds, core: 'slope', outer: 'rafters', fill: false });
    expect(roofPlateStrips(f.model, roof())).toHaveLength(0);
    expect(inside()).toEqual(now);
  });
});
