import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import type { Opening } from '../opening/types.ts';

describe('pravidla-interakce / přesun a kopie 7: kopie prvku s vazbami', () => {
  function frame() {
    const p = beamProject();
    const purlin = (y: number) =>
      p.beam({ role: 'purlin', start: { x: 0, y, z: 2600 }, end: { x: 6000, y, z: 2600 } });
    const p1 = purlin(0);
    const p2 = purlin(3000);
    const post = p.beam({ role: 'post', start: { x: 2000, y: 0, z: 0 }, end: { x: 2000, y: 0, z: 2500 } });
    p.run('beam.update', { beamIds: [post], endCut: { kind: 'element', elementId: p1 } });
    return { ...p, p1, p2, post };
  }

  it('pravidla-interakce / přesun a kopie 7: kopie sloupku pod jinou vaznici se připojí k ní, podél téže vaznice zůstane', () => {
    const { run, get, p1, p2, post } = frame();
    const [under2] = run('selection.copy', { beamIds: [post], vector: { x: 0, y: 3000 } });
    expect(get(under2 as string).endCut).toEqual({ kind: 'element', elementId: p2 });
    const [along] = run('selection.copy', { beamIds: [post], vector: { x: 1500, y: 0 } });
    expect(get(along as string).endCut).toEqual({ kind: 'element', elementId: p1 });
  });

  it('pravidla-interakce / přesun a kopie 7: bez vhodného prvku v cíli se vazba uvolní (kolmý řez)', () => {
    const { run, get, post } = frame();
    const [free] = run('selection.copy', { beamIds: [post], vector: { x: 0, y: 1500 } });
    expect(get(free as string).endCut).toBeUndefined();
  });

  it('pravidla-interakce / přesun a kopie 7: kopie sloupku s vaznicí se připojí ke kopii vaznice', () => {
    const { run, get, p1, post } = frame();
    const made = run('selection.copy', { beamIds: [p1, post], vector: { x: 0, y: 6000 } });
    expect(get(made[1] as string).endCut).toEqual({ kind: 'element', elementId: made[0] });
  });
});

describe('pravidla-interakce / přesun a kopie: otvory jdou se stěnou, samotné po stěně', () => {
  it('pravidla-interakce / přesun a kopie 6: otvor ve stěně posunutý spolu se stěnou se nepromítá dvakrát; samotný jde po stěně', () => {
    const { ed, run, storeyId } = beamProject();
    const typeId = Object.keys(ed.model.wallTypes)[0];
    const [w] = run('wall.create', {
      storeyId,
      typeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 6000, y: 0 } },
    });
    const [o] = run('opening.create', { wallId: w, offset: 1000, width: 900, height: 2000, sill: 0 });
    const op = () => ed.model.openings[o as string] as Opening;
    run('selection.move', { wallIds: [w], openingIds: [o], vector: { x: 0, y: 500 } });
    expect(op().offset).toBe(1000);
    run('selection.move', { openingIds: [o], vector: { x: 700, y: 0, z: 850 } });
    expect(op().offset).toBe(1700);
    expect(op().sill).toBe(850);
    const made = run('selection.copy', { wallIds: [w], openingIds: [o], vector: { x: 0, y: 3000 } });
    expect(Object.values(ed.model.openings).filter((x) => x.hostId === made[0])).toHaveLength(1);
  });
});
