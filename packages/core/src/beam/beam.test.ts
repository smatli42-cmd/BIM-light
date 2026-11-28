import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { migrate } from '../persistence/migrate.ts';
import { PROJECT_MIGRATIONS } from '../persistence/project-file.ts';
import { beamLength, beamSolid, beamVolume } from './geometry.ts';

describe('rozhodnutí 11 / krovy S4a: prvek trám', () => {
  it('rozhodnutí 11 / krovy: typ = průřez + materiál C24, knihovna tesařských průřezů, migrace 46 → 47', () => {
    const { ed } = beamProject();
    const names = Object.values(ed.model.beamTypes).map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['80/160 C24', '140/140 C24', '160/200 C24', '60/160 C24']));
    expect(ed.model.materials['mat-timber-c24']?.hatchId).toBe('hatch.drevo');
    expect(ed.model.display.hatches['hatch.drevo']).toBeDefined();
    expect(Object.values(ed.model.display.layers).find((l) => l.categories.includes('beam'))?.name).toBe(
      'Krov',
    );
    const { beamTypes: _b, ...old } = ed.model;
    const res = migrate({ ...old, schemaVersion: 46 }, 47, PROJECT_MIGRATIONS);
    expect(res.ok && Object.keys((res.data as { beamTypes: object }).beamTypes)).toHaveLength(12);
  });

  it('rozhodnutí 11 / krovy: role určuje třídu IFC a výchozí průřez (sloupek IfcColumn, krokev IfcMember)', () => {
    const { beam, get } = beamProject();
    const post = get(beam({ role: 'post', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 0, z: 2000 } }));
    expect(post.ifcClass).toBe('IfcColumn');
    expect(post.typeId).toBe('beam-type-140x140');
    const r = get(beam({ role: 'rafter', start: { x: 0, y: 0, z: 0 }, end: { x: 4000, y: 0, z: 3000 } }));
    expect(r.ifcClass).toBe('IfcMember');
    expect(r.typeId).toBe('beam-type-80x160');
    const g = get(beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 1000, y: 0, z: 0 } }));
    expect([g.ifcClass, g.role, g.status, g.discipline]).toEqual(['IfcBeam', 'beam', 'new', 'structure']);
  });

  it('základ 12: body osy jsou výšky nad podlažím – posun podlaží posune trám', () => {
    const { ed, beam, get, run, storeyId } = beamProject();
    const id = beam({ role: 'purlin', start: { x: 0, y: 0, z: 2500 }, end: { x: 6000, y: 0, z: 2500 } });
    run('storey.update', { storeyId, elevation: 3000 });
    const s = beamSolid(ed.model, get(id));
    expect(s.axis.a.z).toBe(5500);
    expect(beamLength(get(id))).toBe(6000);
    expect(beamVolume(ed.model, get(id))).toBe(160 * 200 * 6000);
  });

  it('S4a: zarovnání osy (horní líc) a natočení kolem osy mění polohu průřezu', () => {
    const { ed, beam, get } = beamProject();
    const id = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 1000, y: 0, z: 0 }, vAlign: 'top' });
    const zs = beamSolid(ed.model, get(id)).startRing.map((p) => Math.round(p.z));
    expect(Math.max(...zs)).toBe(0);
    expect(Math.min(...zs)).toBe(-100);
    const r = beam({
      start: { x: 0, y: 0, z: 0 },
      end: { x: 1000, y: 0, z: 0 },
      rotation: 90,
      typeId: 'beam-type-80x160',
    });
    const rz = beamSolid(ed.model, get(r)).startRing.map((p) => Math.round(p.z));
    expect(Math.max(...rz) - Math.min(...rz)).toBe(80);
  });

  it('základ 16: ruční úprava trámu z generátoru ho zamkne; kopie je ruční prvek', () => {
    const { ed, beam, get, run } = beamProject();
    const id = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 1000, y: 0, z: 0 } });
    const gen = { ...get(id), generator: { generatorId: 'krov-1', locked: false } };
    ed.load({ ...ed.model, elements: { ...ed.model.elements, [id]: gen } });
    run('beam.moveEnd', { beamId: id, end: 'end', point: { x: 2000, y: 0 } });
    expect(get(id).generator).toEqual({ generatorId: 'krov-1', locked: true });
    expect(get(id).end).toEqual({ x: 2000, y: 0, z: 0 });
    const [copy] = run('beam.move', { beamIds: [id], vector: { x: 0, y: 900 }, copy: true });
    expect(get(copy as string).generator).toBeUndefined();
  });

  it('S4a: příkazy odmítnou nulovou osu, neznámý typ a body osy u více trámů', () => {
    const { ed, beam, storeyId } = beamProject();
    const p = { x: 0, y: 0, z: 0 };
    expect(ed.execute('beam.create', { storeyId, start: p, end: p }).ok).toBe(false);
    expect(ed.execute('beam.create', { storeyId, start: p, end: { x: 9, y: 0, z: 0 } }).ok).toBe(false);
    expect(
      ed.execute('beam.create', { storeyId, typeId: 'x', start: p, end: { x: 900, y: 0, z: 0 } }).ok,
    ).toBe(false);
    const a = beam({ start: p, end: { x: 1000, y: 0, z: 0 } });
    const b = beam({ start: p, end: { x: 0, y: 1000, z: 0 } });
    expect(ed.execute('beam.update', { beamIds: [a, b], start: { x: 5, y: 5, z: 0 } }).ok).toBe(false);
    expect(ed.execute('beam.update', { beamIds: [a, b], role: 'collar', status: 'existing' }).ok).toBe(true);
  });

  it('pravidla-interakce / Výběr: Del smaže trám (selection.delete beamIds), Undo vrátí', () => {
    const { ed, beam } = beamProject();
    const id = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 1000, y: 0, z: 0 } });
    expect(ed.execute('selection.delete', { beamIds: [id] }).ok).toBe(true);
    expect(ed.model.elements[id]).toBeUndefined();
    ed.undo();
    expect(ed.model.elements[id]).toBeDefined();
  });
});
