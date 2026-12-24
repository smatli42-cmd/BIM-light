// Značky prvků krovu – oprava, která mění kresbu (docs/revize/2026-12-24-data-ai.md RD-88).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { beamTagPrims } from './tags.ts';
import { type Beam } from './types.ts';

/** Značky pozic dvou stejných fošen 160 mm od sebe v domě posunutém o `x`. */
function pairTags(x: number) {
  const f = fixture();
  const [a] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'collar',
    start: { x: 0, y: 0, z: 0 },
    end: { x: 4000, y: 0, z: 0 },
  });
  const beam = f.model.elements[a!] as Beam;
  const ring = { pen: 1, color: '#000000', dash: [] } as never;
  const place = (y: number) => ({
    beam,
    at: { x: x + 2000, y: y + x },
    dir: { x: 1, y: 0 },
    ring,
    label: null,
  });
  return (gap: number) =>
    beamTagPrims(f.model, [place(0), place(gap)], { scale: 50, sizes: f.model.display.paperSizes }).filter(
      (p) => p.kind === 'text',
    ).length;
}

describe('revize 2026-12-24 RD-88: značka párové kleštiny', () => {
  it('RD-88: dvě fošny těsně u sebe mají jednu značku, ať dům stojí kdekoli', () => {
    // 300 mm: kroužky (průměr 325 mm v 1:50) by se ještě překryly.
    for (let x = 0; x < 600; x += 37) for (const gap of [160, 300]) expect(pairTags(x)(gap)).toBe(1);
  });

  it('RD-88: stejné prvky metr od sebe mají značku každý', () => {
    for (let x = 0; x < 600; x += 37) expect(pairTags(x)(1000)).toBe(2);
  });
});
