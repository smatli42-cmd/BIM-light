import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { drawView } from '../view/draw-view.ts';

const of = (prims: readonly Primitive[], id: string, role: string) =>
  prims.filter((p) => p.source.elementId === id && p.source.role === role);

describe('ČSN 01 3420 / kresba krovu (docs/STAV-krov.md)', () => {
  it('ČSN 01 3420 / půdorys krovu: vodorovné prvky silnější čarou než šikmé (krokve, pásky)', () => {
    const { ed, beam, run, viewId } = beamProject();
    // Pohled shora na celý krov: rovina řezu nad hřebenem.
    run('view.setCutPlane', { viewId, height: 9000 });
    const purlin = beam({
      role: 'purlin',
      start: { x: 0, y: 2000, z: 2800 },
      end: { x: 6000, y: 2000, z: 2800 },
    });
    const rafter = beam({
      role: 'rafter',
      start: { x: 1000, y: 0, z: 800 },
      end: { x: 1000, y: 4000, z: 4800 },
    });
    const prims = drawView(ed.model, viewId).primitives;
    const pen = (id: string) => {
      const l = of(prims, id, 'trám pod řezem')[0];
      return l?.kind === 'line' ? l.stroke.pen : -1;
    };
    expect(pen(purlin)).toBeGreaterThan(pen(rafter));
  });

  it('ČSN 01 3420 / řez: krokev proříznutá napříč má úhlopříčky, podélně ne; jemná podrobnost šrafa dřeva', () => {
    const { ed, beam, run } = beamProject();
    const rafter = beam({ role: 'rafter', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 4000, z: 4000 } });
    const [across] = run('section.create', { start: { x: -1000, y: 2000 }, end: { x: 1000, y: 2000 } });
    const [along] = run('section.create', { start: { x: 0, y: -1000 }, end: { x: 0, y: 5000 } });
    const draw = (id: string | undefined) => drawSection(ed.model, id as string).primitives;
    expect(of(draw(across), rafter, 'kříž průřezu')).toHaveLength(2);
    expect(of(draw(along), rafter, 'kříž průřezu')).toHaveLength(0);
  });
});
