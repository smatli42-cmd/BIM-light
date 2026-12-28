// Fronta PS-1: přetření roviny střechy drží svou rovinu, i když se hrany obrysu přečíslují.
import { describe, expect, it } from 'vitest';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';

function setup() {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes)[0]!.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  const [roofId = ''] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect,
    shape: 'gable',
    slope: 40,
  });
  f.run('surface.setPattern', { elementId: roofId, face: 'plane:0', angle: 30 });
  const roof = (id = roofId) => f.model.elements[id] as Roof;
  /** Středy půdorysů přetřených rovin (y) – rovina 0 je u okapu y = 0. */
  const painted = (r = roof()) =>
    Object.keys(r.surfaces ?? {}).map((k) => {
      const pts = roofGeometry(f.model, r).planes.find((p) => `plane:${p.edge}` === k)?.polygon ?? [];
      return pts.reduce((s, p) => s + p.y, 0) / pts.length;
    });
  return { f, roofId, roof, painted };
}

describe('fronta PS-1: povrch roviny střechy po změně obrysu', () => {
  it('fronta PS-1: obrys od jiného bodu a vložený bod – přetřená zůstane rovina u téhož okapu', () => {
    const { f, roofId, roof, painted } = setup();
    expect(painted()[0]).toBeLessThan(4000);
    const { outline: o, edges: e } = roof();
    f.run('roof.setOutline', { roofId, outline: [...o.slice(1), o[0]], edges: [...e.slice(1), e[0]] });
    expect(Object.keys(roof().surfaces ?? {})).toEqual(['plane:3']);
    expect(painted()[0]).toBeLessThan(4000);
  });

  it('fronta PS-1: zrcadlená střecha i její kopie mají přetřenou tutéž rovinu', () => {
    const mirror = { a: { x: 20000, y: 0 }, b: { x: 20000, y: 1000 } };
    const { f, roofId, painted } = setup();
    const made = f.run('selection.transform', { roofIds: [roofId], mirror, copy: true });
    const copy = made.map((id) => f.model.elements[id]).find((x) => x?.category === 'roof') as Roof;
    expect(painted(copy)).toHaveLength(1);
    expect(painted(copy)[0]).toBeLessThan(4000);
    f.run('selection.transform', { roofIds: [roofId], mirror });
    expect(painted()).toHaveLength(1);
    expect(painted()[0]).toBeLessThan(4000);
  });
});
