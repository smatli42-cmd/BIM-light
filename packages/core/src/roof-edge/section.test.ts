import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roofCut, roofProjection } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoof } from '../roof/draw.ts';
import { BASE_GRAPHICS } from '../style/presets/defaults.ts';
import { plainGraphics } from '../style/items/plain.ts';

const TYPE = 'roof-type-tiles-240';

function scene() {
  const f = fixture();
  f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: {}, gutter: {} });
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: TYPE,
    rect: { a: vec(0, 0), b: vec(10000, 6000) },
    shape: 'gable',
    slope: 40,
    overhang: 500,
  });
  return { f, roof: f.model.elements[id!] as Roof };
}

describe('STAV-strechy P3 / 5: čelní prkno a žlab v řezu, pohledu a půdorysu', () => {
  it('STAV-strechy P3 / 5: půdorys – obrys prkna a žlabu čárkovaně nad rovinou řezu, vnější hrana žlabu 149 mm za okapem', () => {
    const { f, roof } = scene();
    const prims = drawRoof(f.model, roof, 1000, plainGraphics(BASE_GRAPHICS));
    const gutter = prims.filter((p) => p.source?.role === 'žlab');
    const fascia = prims.filter((p) => p.source?.role === 'čelní prkno');
    expect(gutter).toHaveLength(8);
    expect(fascia).toHaveLength(8);
    const ys = gutter.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(Math.min(...ys)).toBeCloseTo(-649, 0);
  });

  it('STAV-strechy P3 / 5: řez okapem – prkno 24 mm v čele, žlab Ø 125 vně prkna, obojí se šrafou', () => {
    const { f, roof } = scene();
    const [sid] = f.run('section.create', { start: vec(5000, -2500), end: vec(5000, 8500) });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sid!]!);
    const p = f.model.roofTypes[TYPE]!.edgeProfiles!;
    const cut = roofCut(f.model, roof, frame, null);
    const us = (m: string) =>
      cut.filter((x) => x.materialId === m).flatMap((x) => x.shapes.flatMap((s) => s.outer.map((q) => q.x)));
    // u = y + 2500: čelo okapu u = 2000, prkno 1976–2000, žlab 1851–1976 (a zrcadlově u 9000).
    const gutter = us(p.gutter!.materialId).filter((u) => u < 5000);
    expect(Math.min(...gutter)).toBeCloseTo(1851, 0);
    expect(Math.max(...gutter)).toBeCloseTo(1976, 0);
    const box = cut.find((x) => x.materialId === p.gutter!.materialId)!.band;
    expect(box.sideB).toBeCloseTo(62.5, 0);
    expect(cut.filter((x) => x.materialId === p.gutter!.materialId)).toHaveLength(2);
    // Pohled: profily se promítnou s rovinou (silueta sahá za čelo okapu).
    const proj = roofProjection(f.model, roof, frame, null);
    const all = proj.flatMap((x) => x.shapes.flatMap((s) => s.outer.map((q) => q.x)));
    expect(Math.min(...all)).toBeLessThan(1900);
  });
});
