// Doplněno podle schválných chyb (revize 30. 12. 2026): co u trámů nehlídal žádný test.
import { describe, expect, it } from 'vitest';
import { effectiveFrame } from '../section/frame.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { fixture } from '../testing/fixture.ts';
import { inferBracePlace } from './brace.ts';
import { turnedPlace } from './carry.ts';
import { trimmerAxis } from './members.ts';
import { beamsAt } from './pick.ts';
import { drawSectionBeamTags } from './section-tags.ts';
import { beamTagPrims } from './tags.ts';
import type { Beam, BeamPlace } from './types.ts';

const K = 'připomínky krov 2026-11-29';
const at = (x: number, y: number, z = 0) => ({ x, y, z });

describe(`${K}: vazby prvků krovu`, () => {
  it(`${K}: fošna kleštiny po zrcadlení přejde na druhou stranu páru, po posunu zůstane`, () => {
    const side = (s: 1 | -1, mirrored: boolean) => {
      const p: BeamPlace = { kind: 'collar', rafterIds: ['a', 'b'], z: 2400, side: s };
      return turnedPlace(p, { at: (q) => q, dz: 100, mirrored });
    };
    expect(side(1, true)).toMatchObject({ side: -1, z: 2500 });
    expect(side(-1, true)).toMatchObject({ side: 1, z: 2500 });
    expect(side(1, false)).toMatchObject({ side: 1 });
    expect(side(-1, false)).toMatchObject({ side: -1 });
  });

  it(`${K}: výměna mezi krokvemi, které nejsou rovnoběžné, skončí přesně na ose druhé`, () => {
    const f = beamProject();
    const a = f.beam({ role: 'rafter', start: at(1000, 500), end: at(1000, 4500, 4000) });
    const b = f.beam({ role: 'rafter', start: at(2000, 500), end: at(3000, 4500, 4000) });
    const axis = trimmerAxis(f.ed.model, f.get(a), f.get(b), { x: 1000, y: 2500 });
    expect(axis).toMatchObject({ start: { x: 1000, y: 2500 }, end: { x: 2500, y: 2500 } });
    if (typeof axis !== 'string') expect(axis.end.z).toBeCloseTo(axis.start.z, 0);
  });

  it(`${K}: trám označený jako pásek, který nestojí mezi dvěma trámy, umístění nemá`, () => {
    const f = beamProject();
    const purlin = f.beam({ role: 'purlin', start: at(0, 0, 2900), end: at(6000, 0, 2900) });
    const cut = (elementId: string) => ({ kind: 'element' as const, elementId });
    const id = f.beam({ role: 'brace', start: at(1000, 0, 1800), end: at(2000, 0, 2800) });
    const b: Beam = { ...f.get(id), startCut: cut('neni'), endCut: cut(purlin) };
    expect(inferBracePlace(f.ed.model, b)).toBeNull();
    expect(inferBracePlace(f.ed.model, { ...b, startCut: cut(purlin), endCut: cut('neni') })).toBeNull();
  });

  it(`${K}: typ se zakončením „ke střeše“ váže nový trám na střechu nad ním, mimo ni ne`, () => {
    const f = beamProject();
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } },
      shape: 'gable',
    });
    const first = f.beam({ role: 'post', start: at(2000, 2000), end: at(2000, 2000, 2600) });
    const typeId = f.get(first).typeId;
    f.run('beamType.update', { typeId, endCut: { kind: 'roof' } });
    const post = (x: number) =>
      f.get(f.beam({ role: 'post', typeId, start: at(x, 2000), end: at(x, 2000, 2600) }));
    expect(post(3000).endCut).toEqual({ kind: 'roof', roofId });
    expect(post(12000).endCut).toBeUndefined();
  });
});

describe('pravidla-interakce / Výběr: trámy blízko sebe', () => {
  it('pravidla-interakce / Výběr: první je trám pod kurzorem, další až pak, ať vznikly v jakémkoli pořadí', () => {
    for (const order of [
      [0, 180],
      [180, 0],
    ]) {
      const f = beamProject();
      const ids = order.map((y) => f.beam({ role: 'rafter', start: at(0, y), end: at(4000, y) }));
      const view = f.ed.model.views[f.viewId]!;
      expect(beamsAt(f.ed.model, view, { x: 2000, y: 0 }, 300)[0]).toBe(ids[order.indexOf(0)]);
    }
  });
});

describe('S4d: popis prvku krovu leží vedle osy a běží po ní', () => {
  const f = fixture();
  const [id = ''] = f.run('beam.create', {
    ...{ storeyId: f.storeyId, role: 'rafter' },
    ...{ start: at(1000, 3000, 500), end: at(5000, 3000, 4500) },
  });
  const beam = f.model.elements[id] as Beam;
  const sizes = f.model.display.paperSizes;
  const texts = (dir: { x: number; y: number }) =>
    beamTagPrims(f.model, [{ beam, at: at(2000, 1000), dir, ring: null, label: '#000000' }], {
      scale: 50,
      sizes,
    });
  const off = 0.9 * sizes.labelText * 50;

  it('S4d: u vodorovného prvku nad osou, u svislého vlevo od ní', () => {
    expect(texts({ x: 1, y: 0 })[0]).toMatchObject({ at: { x: 2000, y: 1000 + off }, angle: 0 });
    const [up] = texts({ x: 0, y: 1 });
    expect(up?.kind === 'text' && [up.at.x, up.at.y, up.angle].map((v) => Math.round(v * 100) / 100)).toEqual(
      [2000 - off, 1000, 1.57],
    );
  });

  it('S4d: v řezu je popis v polovině krokve a pod jejím sklonem', () => {
    const [sectionId = ''] = f.run('section.create', {
      ...{ start: { x: 0, y: 2000 }, end: { x: 6000, y: 2000 } },
    });
    const s = f.model.sections[sectionId]!;
    const g = {
      item: () => ({ stroke: null }),
      effect: { lineColor: '#000000' },
    } as unknown as ElementGraphics;
    const [text] = drawSectionBeamTags(
      f.model,
      s,
      [{ beam, g }],
      effectiveFrame(f.model.sectionPresets, s),
      new Set([id]),
    ).filter((p) => p.kind === 'text');
    if (text?.kind !== 'text') throw new Error('popis chybí');
    // Osa 45°: popis je o `off` kolmo od středu osy; směr doprava nebo doleva podle pohledu řezu.
    expect(Math.abs(text.angle)).toBeCloseTo(Math.PI / 4, 3);
    expect(text.at.y - 2500).toBeCloseTo(0.9 * sizes.labelText * s.scale * Math.SQRT1_2, 0);
    expect(drawSectionBeamTags(f.model, s, [{ beam, g }], effectiveFrame(f.model.sectionPresets, s), new Set())).toEqual([]); // prettier-ignore
  });
});
