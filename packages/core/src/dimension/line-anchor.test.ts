import { describe, expect, it } from 'vitest';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import { dimensionLine } from './align.ts';
import { measureDimension } from './measure.ts';

/** Trvalá kóta mezi líci dvou stěn, kótovací čára usazená bodem (jako myší). */
function placed(f: Fixture, a: Id, b: Id, at: { x: number; y: number }): Id {
  const [id] = f.run('dimension.createSet', {
    viewId: f.viewId,
    items: [
      {
        kind: 'linear',
        refs: [
          { wallId: a, face: 'ref' },
          { wallId: b, face: 'ref' },
        ],
      },
    ],
    point: at,
  });
  return id as Id;
}
const lineC = (f: Fixture, id: Id) => dimensionLine(f.model, f.model.dimensions[id]!)!.c;

describe('základ 25 a pravidla-interakce / kóty 4: kóta drží polohu vůči své stěně (oprava 2026-12-18)', () => {
  it('posun horní stěny: kóta nad ní jde s ní (odsazení zůstane), kóta pod spodní stojí', () => {
    const f = fixture();
    const [left, top, right] = room(f);
    const above = placed(f, left, right, { x: 2000, y: 3800 });
    const below = placed(f, left, right, { x: 2000, y: -800 });
    expect(lineC(f, above)).toBeCloseTo(3800);
    f.run('wall.offset', { wallId: top, distance: 500 });
    expect(lineC(f, above)).toBeCloseTo(4300);
    expect(lineC(f, below)).toBeCloseTo(-800);
    expect(measureDimension(f.model, f.model.dimensions[above]!)).toBeCloseTo(4000);
  });

  it('posun levé stěny: svislá kóta vpravo od pravé stěny stojí, hodnota se přepočítá', () => {
    const f = fixture();
    const [left, top, , bottom] = room(f);
    const id = placed(f, top, bottom, { x: 4800, y: 1500 });
    const before = measureDimension(f.model, f.model.dimensions[id]!);
    f.run('wall.offset', { wallId: left, distance: 700 });
    expect(lineC(f, id)).toBeCloseTo(4800);
    expect(measureDimension(f.model, f.model.dimensions[id]!)).toBeCloseTo(before);
  });
});
