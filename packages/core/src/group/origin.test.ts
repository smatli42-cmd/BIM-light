// Počátek skupiny a odsazení (skupiny-rozbor 12): počátek patří typu (posun / natočení ve všech instancích,
// prvky stojí), odsazení zvedne jednu instanci.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import type { Beam } from '../beam/types.ts';
import { leafMembers } from './members.ts';

function setup() {
  const f = fixture();
  const [beam] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'beam',
    start: { x: 0, y: 0, z: 2500 },
    end: { x: 3000, y: 0, z: 2500 },
  });
  const [g] = f.run('group.create', { memberIds: [beam], name: 'P' });
  const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 5000 } });
  return { f, beam: beam as Id, g: g as Id, g2: g2 as Id };
}

describe('skupiny-rozbor 12: počátek a odsazení skupiny', () => {
  it('rozbor 12: posun počátku – prvky stojí, počátek se posune ve všech instancích stejně', () => {
    const { f, beam, g, g2 } = setup();
    const before = JSON.stringify(f.model.elements);
    f.run('group.setOrigin', { groupId: g, point: { x: 0, y: 0 } });
    expect(JSON.stringify(f.model.elements)).toBe(before);
    expect(f.model.groups[g]?.placement).toMatchObject({ x: 0, y: 0 });
    expect(f.model.groups[g2]?.placement).toMatchObject({ x: 0, y: 5000 });
    // Otočení kopie jde teď kolem nového počátku a změna se přenáší dál správně.
    f.run('beam.moveEnd', { beamId: beam, end: 'end', point: { x: 4000, y: 0 } });
    const copy = f.model.elements[leafMembers(f.model, g2)[0] as Id] as Beam;
    expect([Math.round(copy.start.x), Math.round(copy.start.y), Math.round(copy.end.x)]).toEqual([
      0, 5000, 4000,
    ]);
  });

  it('rozbor 12: natočení počátku o 90° – prvky stojí, umístění všech instancí se natočí', () => {
    const { f, g, g2 } = setup();
    const before = JSON.stringify(f.model.elements);
    f.run('group.setOrigin', { groupId: g, angleDeg: 90 });
    expect(JSON.stringify(f.model.elements)).toBe(before);
    expect(f.model.groups[g]?.placement.rotationDeg).toBe(90);
    expect(f.model.groups[g2]?.placement.rotationDeg).toBe(90);
  });

  it('rozbor 12: odsazení instance o 300 mm zvedne její trám, druhá instance stojí', () => {
    const { f, beam, g, g2 } = setup();
    f.run('group.setOffset', { groupId: g, z: 300 });
    expect((f.model.elements[beam] as Beam).start.z).toBe(2800);
    expect(f.model.groups[g]?.placement.z).toBe(300);
    const other = f.model.elements[leafMembers(f.model, g2)[0] as Id] as Beam;
    expect(other.start.z).toBe(2500);
  });
});
