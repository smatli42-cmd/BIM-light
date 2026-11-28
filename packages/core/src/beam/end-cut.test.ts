import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { beamCutLength, beamLength, beamSolid, beamVolume } from './geometry.ts';

const rafter = { role: 'rafter', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 4000, z: 4000 } };

describe('hlášení uživatele 2026-11-28 / krov S4a: zakončení konců a zarovnání osy', () => {
  it('zakončení: kolmý řez = průřez × délka osy; svislý řez u hřebene = olovnice, objem odpovídá', () => {
    const { ed, beam, get, run } = beamProject();
    const id = beam(rafter);
    const b0 = get(id);
    expect(beamVolume(ed.model, b0)).toBeCloseTo(80 * 160 * beamLength(b0), 0);
    run('beam.update', { beamIds: [id], endCut: { kind: 'vertical' } });
    const s = beamSolid(ed.model, get(id));
    // Čelo u konce je svislé: všechny body s y ≥ 4000 − ε leží v rovině y = 4000.
    const ys = s.faces.flat().map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(4000, 6);
    // Krokev 45°, průřez 160: svislý řez ubere / přidá trojúhelník; objem = průřez × délka osy (střed na ose).
    expect(beamVolume(ed.model, get(id))).toBeCloseTo(80 * 160 * beamLength(get(id)), -2);
    expect(beamCutLength(ed.model, get(id))).toBeCloseTo(beamLength(get(id)) + 80, 0);
  });

  it('zakončení: vodorovný řez u okapu – spodek tělesa vodorovně v úrovni konce osy', () => {
    const { ed, beam, get, run } = beamProject();
    const id = beam({ ...rafter, vAlign: 'bottom' });
    run('beam.update', { beamIds: [id], startCut: { kind: 'horizontal' } });
    const zs = beamSolid(ed.model, get(id))
      .faces.flat()
      .map((p) => p.z);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
  });

  it('zakončení: sloupek oříznutý k vaznici a ke stropu – konce na lících prvků', () => {
    const { ed, beam, get, run, storeyId } = beamProject();
    const purlin = beam({
      role: 'purlin',
      start: { x: -2000, y: 0, z: 2800 },
      end: { x: 2000, y: 0, z: 2800 },
      vAlign: 'top',
    });
    const [slab] = run('slab.create', {
      storeyId,
      typeId: Object.keys(ed.model.slabTypes)[0],
      rect: { a: { x: -3000, y: -3000 }, b: { x: 3000, y: 3000 } },
    });
    const post = beam({ role: 'post', start: { x: 0, y: 0, z: 500 }, end: { x: 0, y: 0, z: 2500 } });
    run('beam.update', {
      beamIds: [post],
      endCut: { kind: 'element', elementId: purlin },
      startCut: { kind: 'element', elementId: slab },
    });
    const zs = beamSolid(ed.model, get(post))
      .faces.flat()
      .map((p) => p.z);
    expect(Math.max(...zs)).toBeCloseTo(2600, 6);
    const top = Object.values(ed.model.elements).find((e) => e.id === slab);
    expect(top).toBeDefined();
    expect(Math.min(...zs)).toBeLessThan(500);
    expect(
      ed.execute('beam.update', { beamIds: [post], endCut: { kind: 'element', elementId: post } }).ok,
    ).toBe(false);
    expect(ed.execute('beam.update', { beamIds: [post], endCut: { kind: 'angle', angle: 89 } }).ok).toBe(
      false,
    );
  });

  it('zarovnání: změna u hotového trámu posune osu, těleso zůstane; keepAxis = těleso se posune', () => {
    const { ed, beam, get, run } = beamProject();
    const id = beam({ ...rafter, vAlign: 'center' });
    const before = beamSolid(ed.model, get(id)).faces.flat();
    run('beam.update', { beamIds: [id], vAlign: 'bottom' });
    const after = beamSolid(ed.model, get(id)).faces.flat();
    const zs = (ps: typeof before) => [Math.min(...ps.map((p) => p.z)), Math.max(...ps.map((p) => p.z))];
    expect(zs(after)[0]).toBeCloseTo(zs(before)[0] as number, 0);
    expect(get(id).start.z).toBeCloseTo(-80 / Math.SQRT2, 0);
    run('beam.update', { beamIds: [id], vAlign: 'top', keepAxis: true });
    expect(get(id).start.z).toBeCloseTo(-80 / Math.SQRT2, 0);
  });
});
