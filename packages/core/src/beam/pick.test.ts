import { describe, expect, it } from 'vitest';
import { boxSelect } from '../selection/box.ts';
import { snapOutlines } from '../snap/outline-snap.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { allBeams } from './queries.ts';
import { beamsAt } from './pick.ts';

describe('pravidla-interakce / Výběr a kopie s polem: trámy krovu (S4a)', () => {
  it('pravidla-interakce / Výběr: klik do trámu ho vybere, mimo ne; rámeček zprava přes vazbu vybere celou vazbu', () => {
    const { ed, beam, viewId } = beamProject();
    const view = ed.model.views[viewId];
    if (!view) throw new Error('chybí pohled');
    const a = beam({ role: 'collar', start: { x: 0, y: 0, z: 2400 }, end: { x: 0, y: 6000, z: 2400 } });
    const b = beam({ role: 'post', start: { x: 0, y: 2000, z: 0 }, end: { x: 0, y: 2000, z: 2600 } });
    const far = beam({ start: { x: 3000, y: 0, z: 0 }, end: { x: 3000, y: 6000, z: 0 } });
    expect(beamsAt(ed.model, view, { x: 10, y: 4000 }, 5)).toEqual([a]);
    expect(beamsAt(ed.model, view, { x: 500, y: 4000 }, 5)).toEqual([]);
    const box = { x0: -200, y0: 1000, x1: 200, y1: 3000 };
    expect(boxSelect(ed.model, view, box, true).beamIds.sort()).toEqual([a, b].sort());
    expect(boxSelect(ed.model, view, box, false).beamIds).toEqual([b]);
    expect(boxSelect(ed.model, view, box, true).beamIds).not.toContain(far);
  });

  it('katalog kreslení 2: konce a obrys trámu i hrany střechy jsou body přichytávání', () => {
    const { ed, beam, run, storeyId } = beamProject();
    const id = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 2000, y: 0, z: 0 } });
    run('roof.create', {
      storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } },
      shape: 'gable',
    });
    const outs = snapOutlines(ed.model, storeyId);
    expect(outs.filter((o) => o.ownerId === id).map((o) => o.outline)).toEqual(['beam', 'beam']);
    expect(outs.some((o) => o.outline === 'roof')).toBe(true);
  });

  it('S4a / kopie s polem: rozteč × počet, „rozdělit“ dělí vzdálenost, kopie i svisle (z)', () => {
    const { ed, beam, run } = beamProject();
    const id = beam({ start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 1000, z: 0 } });
    run('selection.copyArray', { beamIds: [id], vector: { x: 900, y: 0 }, count: 3 });
    expect(allBeams(ed.model).map((b) => b.start.x)).toEqual([0, 900, 1800, 2700]);
    run('selection.copyArray', {
      beamIds: [id],
      vector: { x: 0, y: 0, z: 3000 },
      count: 3,
      mode: 'distribute',
    });
    const zs = allBeams(ed.model)
      .filter((b) => b.start.x === 0)
      .map((b) => b.start.z);
    expect(zs).toEqual([0, 1000, 2000, 3000]);
    expect(ed.execute('selection.copyArray', { beamIds: [id], vector: { x: 0, y: 0 }, count: 2 }).ok).toBe(
      false,
    );
    expect(ed.execute('selection.copyArray', { vector: { x: 10, y: 0 }, count: 2 }).ok).toBe(false);
  });

  it('S4a / kopie s polem: obecný příkaz kopíruje i stěny (s napojením)', () => {
    const { ed, run, storeyId } = beamProject();
    const typeId = Object.keys(ed.model.wallTypes)[0];
    const [w] = run('wall.create', {
      storeyId,
      typeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 3000, y: 0 } },
    });
    const n = Object.keys(ed.model.elements).length;
    const created = run('selection.copyArray', { wallIds: [w], vector: { x: 0, y: 2000 }, count: 2 });
    expect(created).toHaveLength(2);
    expect(Object.keys(ed.model.elements).length).toBe(n + 2);
  });
});

describe('připomínky krov 2026-11-29 / výběr překrytých trámů v půdorysu', () => {
  it('připomínky krov 2026-11-29 / klik mimo střed sloupku pod vaznicí vybere sloupek, vaznice je druhá (Tab)', () => {
    const { ed, beam, viewId } = beamProject();
    const view = ed.model.views[viewId];
    if (!view) throw new Error('chybí pohled');
    const purlin = beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2700 },
      end: { x: 6000, y: 2000, z: 2700 },
    });
    const post = beam({
      role: 'post',
      start: { x: 3000, y: 2000, z: 0 },
      end: { x: 3000, y: 2000, z: 2600 },
    });
    // 40 mm podél vaznice od osy sloupku: osa vaznice je blíž, přesto sloupek (svislý prvek pod ní).
    expect(beamsAt(ed.model, view, { x: 3040, y: 2000 }, 5)).toEqual([post, purlin]);
    expect(beamsAt(ed.model, view, { x: 3200, y: 2000 }, 5)).toEqual([purlin]);
  });
});
