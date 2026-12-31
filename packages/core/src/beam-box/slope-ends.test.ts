// Kaslík u šikminy (zkouška podkroví 31. 12. 2026): vnitřek sahá až k izolaci střechy a trám vedený za šikminu
// střechu nad sebou neřeže. Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofSolids } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { fixture } from '../testing/fixture.ts';
import { roofUnderside } from '../wall-roof/underside.ts';
import { boxBodies, spanLength } from './bodies.ts';
import { meshVolume } from '../mesh/check.ts';
import { solvedBox, solvedBoxes } from './solve.ts';

describe('zkouška podkroví 31. 12. / 4: kaslík na zlomu', () => {
  it('s nízkým dnem nezbude mezi jeho izolací a šikminou prázdný klín', () => {
    const newId = sequentialIds();
    const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
    const box = solvedBoxes(e.model)[0]!;
    const ground = e.model.storeys[box.box.storeyId]!.elevation;
    // Trám dál od šikminy: rovný strop dojde ke kaslíku sám.
    const beamIds = box.box.host.kind === 'beams' ? box.box.host.beamIds : [];
    e.execute('beam.move', { beamIds, vector: { x: 0, y: 400, z: 0 } });
    e.execute('beamBox.update', { beamBoxIds: [box.box.id], bottom: 2650 - ground });
    const s = solvedBoxes(e.model)[0]!;
    expect(s.bottom).toBeCloseTo(2650, 3);
    const [span] = s.spans;
    if (!span) throw new Error('kaslík nemá úsek');
    const fill = boxBodies(e.model, s).filter((x) => x.fill);
    const area = fill.reduce((a, x) => a + meshVolume(x.mesh), 0) / spanLength(s);
    // Ručně: výška čela, vodorovně od čela k šikmině 22° a pod ní trojúhelník.
    const high = span.left.top - s.bottom;
    const run = high / Math.tan((22 * Math.PI) / 180);
    const width = span.right.x - span.left.x - s.thickness;
    expect(run).toBeLessThan(width);
    expect(Math.abs(area / (high * (width - run / 2)) - 1)).toBeLessThan(0.03);
  });
});

describe('zkouška podkroví 31. 12. / 5: trám vedený za šikminu', () => {
  /** Valbová střecha 12 × 9 m, 25°; trám napříč celým domem v ose y 4 500 s horním lícem `z`. */
  const scene = (z: number) => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 25, refOffset: 1000 },
      ...{ rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } }, overhang: 500 },
    });
    const typeId = Object.keys(f.model.beamTypes)[0];
    const at = (x: number) => ({ x, y: 3000, z });
    const [beam = ''] = f.run('beam.create', {
      storeyId: f.storeyId,
      typeId,
      start: at(300),
      end: at(11700),
    });
    const before = f.model;
    const [id = ''] = f.run('beamBox.create', { beamIds: [beam] });
    const roof = (m: Model) => m.elements[roofId] as Roof;
    return { before, after: f.model, id, roof };
  };

  it('kaslík nad střechou nezmění její vrstvy ani spodní líc, ze kterého se počítá plocha místnosti', () => {
    const { before, after, roof } = scene(3600);
    expect(roofSolids(after, roof(after))).toEqual(roofSolids(before, roof(before)));
    expect(roofUnderside(after, roof(after))).toEqual(roofUnderside(before, roof(before)));
  });

  it('kaslík pod střechou skončí tam, kde jeho dno protne šikminu, a bez čela', () => {
    const { after, id, roof } = scene(1900);
    const s = solvedBox(after, id)!;
    const x = 300 + s.spans[0]!.s0;
    const face = roofUnderside({ ...after, beamBoxes: {} }, roof(after)).find((f) => f.a > 0.1)!;
    expect(face.a * x + face.b * 3000 + face.c).toBeCloseTo(s.bottom, 0);
    expect(s.caps).toEqual({ start: false, end: false });
    // Blíž k okapu je líc střechy původní, ne zvednutý na dno kaslíku.
    const low = roofUnderside(after, roof(after)).filter((f) => Math.hypot(f.a, f.b) < 1e-6);
    expect(low.flatMap((f) => f.polygon.map((p) => p.x)).every((v) => v > x - 0.5)).toBe(true);
  });
});
