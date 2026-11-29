// Otočení a zrcadlení výběru všech druhů prvků (skupiny-rozbor 13; pravidla-interakce: Příkazy nad
// výběrem, Skupiny prvků 4): na místě (id zůstanou) i kopií, přes selection.transform.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import type { Beam } from '../beam/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Slab } from '../slab/types.ts';
import type { Wall } from '../wall/types.ts';

const r = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const ROT = { rotate: { center: { x: 0, y: 0 }, angleDeg: 90 } };
const MIR = { mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } } };

function scene() {
  const f = fixture();
  const slabType = Object.values(f.model.slabTypes)[0]?.id;
  const roofType = Object.values(f.model.roofTypes)[0]?.id;
  const [slab] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: slabType,
    outline: [
      { x: 1000, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 1000 },
      { x: 1000, y: 1000 },
    ],
    topOffset: 0,
  });
  const [roof] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: roofType,
    rect: { a: { x: 1000, y: 2000 }, b: { x: 5000, y: 5000 } },
    shape: 'gable',
    slope: 40,
    refOffset: 3000,
  });
  const [beam] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'beam',
    start: { x: 1000, y: 6000, z: 2500 },
    end: { x: 4000, y: 6000, z: 2500 },
    hAlign: 'left',
  });
  const wall = f.line({ x: 1000, y: -3000 }, { x: 5000, y: -3000 });
  return { f, slab: slab as Id, roof: roof as Id, beam: beam as Id, wall };
}

describe('skupiny-rozbor 13 / otočit a zrcadlit všechny druhy (selection.transform)', () => {
  it('rozbor 13: otočení na místě o 90° – deska, střecha, trám, stěna si nechají id', () => {
    const { f, slab, roof, beam, wall } = scene();
    f.run('selection.transform', {
      slabIds: [slab],
      roofIds: [roof],
      beamIds: [beam],
      wallIds: [wall],
      ...ROT,
    });
    const s = f.model.elements[slab] as Slab;
    expect(r(s.outline[0]!)).toEqual({ x: 0, y: 1000 });
    const b = f.model.elements[beam] as Beam;
    expect([r(b.start), r(b.end), b.start.z]).toEqual([{ x: -6000, y: 1000 }, { x: -6000, y: 4000 }, 2500]);
    expect(r((f.model.elements[roof] as Roof).outline[0]!)).toEqual({ x: -2000, y: 1000 });
    expect(r((f.model.elements[wall] as Wall).path.start)).toEqual({ x: 3000, y: 1000 });
  });

  it('rozbor 13: zrcadlení – obrys zůstane proti směru hodin, hrany střechy jdou s ní, trám obrátí bok', () => {
    const { f, slab, roof, beam, wall } = scene();
    const before = f.model.elements[roof] as Roof;
    const gable = before.edges.findIndex((e) => e.kind === 'gable');
    const gableMid = r({
      x: (before.outline[gable]!.x + before.outline[(gable + 1) % 4]!.x) / 2,
      y: (before.outline[gable]!.y + before.outline[(gable + 1) % 4]!.y) / 2,
    });
    const side0 = f.wall(wall).side;
    f.run('selection.transform', {
      slabIds: [slab],
      roofIds: [roof],
      beamIds: [beam],
      wallIds: [wall],
      ...MIR,
    });
    const s = f.model.elements[slab] as Slab;
    const area = s.outline.reduce((a, p, i) => {
      const q = s.outline[(i + 1) % s.outline.length]!;
      return a + p.x * q.y - q.x * p.y;
    }, 0);
    expect(area).toBeGreaterThan(0);
    const after = f.model.elements[roof] as Roof;
    const gableAfter = after.edges
      .map((e, i) => ({ e, i }))
      .filter((x) => x.e.kind === 'gable')
      .map(({ i }) =>
        r({
          x: (after.outline[i]!.x + after.outline[(i + 1) % 4]!.x) / 2,
          y: (after.outline[i]!.y + after.outline[(i + 1) % 4]!.y) / 2,
        }),
      );
    expect(gableAfter).toContainEqual({ x: -gableMid.x, y: gableMid.y });
    expect((f.model.elements[beam] as Beam).hAlign).toBe('right');
    expect(f.wall(wall).side).not.toBe(side0);
  });

  it('rozbor 13: kopie otočením – nové id, originál stojí, kóta mezi stěnami jde s kopií', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 0, y: 3000 });
    const b = f.line({ x: 3000, y: 0 }, { x: 3000, y: 3000 });
    const [dim] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: a, face: 'ref' },
        { wallId: b, face: 'ref' },
      ],
      viewId: f.viewId,
    });
    const n = Object.keys(f.model.dimensions).length;
    const made = f.run('selection.transform', {
      wallIds: [a, b],
      dimensionIds: [dim],
      ...ROT,
      copy: true,
    });
    expect(made).toHaveLength(3);
    expect(Object.keys(f.model.dimensions)).toHaveLength(n + 1);
    expect(r(f.wall(a).path.start)).toEqual({ x: 0, y: 0 });
    expect(r(f.wall(made[0] as Id).path.end)).toEqual({ x: -3000, y: 0 });
  });

  it('rozbor 13 / skupiny 4: skupina s trámem jde otočit kopií – propojená instance převezme změnu otočeně', () => {
    const { f, beam } = scene();
    const [g] = f.run('group.create', { memberIds: [beam] });
    const [g2] = f.run('group.transform', { groupIds: [g], ...ROT, copy: true });
    expect(f.model.groups[g2 as Id]?.placement.rotationDeg).toBe(90);
    f.run('beam.moveEnd', { beamId: beam, end: 'end', point: { x: 5000, y: 6000 } });
    const copy = f.model.groups[g2 as Id]!.memberIds.map((id) => f.model.elements[id] as Beam)[0]!;
    expect(Math.round(Math.hypot(copy.end.x - copy.start.x, copy.end.y - copy.start.y))).toBe(4000);
    expect(Math.round(copy.start.x)).toBe(Math.round(copy.end.x));
  });

  it('rozbor 13 / skupiny 4: celá skupina otočená na místě – id prvků zůstanou, změní se umístění', () => {
    const { f, beam, slab } = scene();
    const [g] = f.run('group.create', { memberIds: [beam, slab] });
    const [c] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 20000 } });
    const keep = f.model.groups[c as Id]!.memberIds;
    f.run('selection.transform', { beamIds: [beam], slabIds: [slab], ...ROT });
    expect(f.model.groups[g as Id]!.memberIds).toEqual([beam, slab]);
    expect(f.model.groups[g as Id]!.placement.rotationDeg).toBe(90);
    expect(f.model.groups[c as Id]!.memberIds).toEqual(keep);
    expect(f.model.groups[c as Id]!.placement.rotationDeg).toBe(0);
  });
});
