import { describe, expect, it } from 'vitest';
import { measureDimension } from '../dimension/measure.ts';
import { pickOutlineRef } from '../dimension/outline-pick.ts';
import { sectionRefCoord } from '../section-dim/points.ts';
import { levelZ } from '../level-dim/value.ts';
import { beamProject } from '../testing/beam-fixture.ts';

function two() {
  const f = beamProject();
  const purlin = (y: number) =>
    f.beam({ role: 'purlin', start: { x: 0, y, z: 2600 }, end: { x: 6000, y, z: 2600 }, vAlign: 'top' });
  const [a, b] = [purlin(1000), purlin(4000)];
  return { ...f, a, b };
}

describe('K3 / kóty k trámům v půdorysu', () => {
  it('K3 / kóta na hranu trámu drží při posunu (asociativní)', () => {
    const f = two();
    // Levý bok první vaznice (y = 1080) × osa druhé (y = 4000).
    const [dim] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: f.a, edge: 0 },
        { outline: 'beam', ownerId: f.b, edge: 4 },
      ],
      offset: 500,
    });
    const value = () =>
      Math.round(measureDimension(f.ed.model, f.ed.model.dimensions[dim as string] as never));
    expect(value()).toBe(2920);
    f.run('beam.move', { beamIds: [f.b], vector: { x: 0, y: 300 } });
    expect(value()).toBe(3220);
  });

  it('K3 / zámek kóty k trámu: posun, který by změnil zamčenou hodnotu, se odmítne', () => {
    const f = two();
    const [dim] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: f.a, edge: 4 },
        { outline: 'beam', ownerId: f.b, edge: 4 },
      ],
      offset: 500,
    });
    f.run('dimension.setLocked', { dimensionId: dim, locked: true });
    const r = f.ed.execute('beam.move', { beamIds: [f.b], vector: { x: 0, y: 300 } });
    expect(r.ok ? '' : r.error.code).toBe('lock-violation');
  });

  it('K3 / nástroj Kóta najde hranu a osu trámu pod kurzorem', () => {
    const f = two();
    const view = f.ed.model.views[f.viewId] as never;
    expect(pickOutlineRef(f.ed.model, view, { x: 3000, y: 1002 }, 20)?.ref).toEqual({
      outline: 'beam',
      ownerId: f.a,
      edge: 4,
    });
    expect(pickOutlineRef(f.ed.model, view, { x: 3000, y: 1078 }, 20)?.ref.edge).toBe(0);
  });
});

describe('K3 / kóty k trámům v řezu', () => {
  it('K3 / horní, spodní hrana a osa trámu v řezu sledují posun vaznice', () => {
    const f = two();
    const [sec] = f.run('section.create', { start: { x: 3000, y: -1000 }, end: { x: 3000, y: 6000 } });
    const s = f.ed.model.sections[sec as string] as never;
    const top = { kind: 'edge', elementId: f.a, edge: 'top' } as const;
    expect([levelZ(f.ed.model, top), levelZ(f.ed.model, { ...top, edge: 'bottom' })]).toEqual([2600, 2400]);
    const axis = { kind: 'side', elementId: f.a, side: 'axis' } as const;
    const u0 = sectionRefCoord(f.ed.model, s, axis);
    f.run('beam.move', { beamIds: [f.a], vector: { x: 0, y: 200, z: 100 } });
    expect(levelZ(f.ed.model, top)).toBe(2700);
    expect(Math.abs((sectionRefCoord(f.ed.model, s, axis) ?? 0) - (u0 ?? 0))).toBe(200);
    const [d] = f.run('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'side', elementId: f.a, side: 'axis' },
      b: { kind: 'side', elementId: f.b, side: 'axis' },
      offset: 3000,
    });
    expect(f.ed.model.sectionDims[d as string]?.orientation).toBe('horizontal');
  });
});
