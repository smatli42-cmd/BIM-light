import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { findHatch } from '../hatch/project.ts';
import type { Hatch } from '../hatch/types.ts';
import { fixture } from '../testing/fixture.ts';
import { patternLines3d, PATTERN_OFFSET_3D } from './mesh.ts';

const hatch = (id: string) => findHatch(fixture().model.display, id) as Hatch;
const pattern = (id: string, angle = 0) => ({
  hatch: hatch(id),
  angle,
  stroke: { pen: 1, color: '#000000', lineType: 'solid' as const },
});
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
/** Body úseček po trojicích (všechny tahy dohromady). */
const segments = (lines: readonly { positions: readonly number[] }[]) => {
  const p = lines.flatMap((l) => l.positions);
  return Array.from({ length: p.length / 6 }, (_, i) => [
    v(p[i * 6]!, p[i * 6 + 1]!, p[i * 6 + 2]!),
    v(p[i * 6 + 3]!, p[i * 6 + 4]!, p[i * 6 + 5]!),
  ]);
};

describe('navrh-povrchove-srafy 5 a 6.1 (P4): povrchová šrafa na plochách těles ve 3D', () => {
  it('jižní líc 6 × 3 m ze dvou kusů (pod a nad oknem): plech po 500 mm od levého rohu, 2 mm před lícem', () => {
    // Líc v rovině y = 0 s normálou −y (k divákovi z jihu), dva obdélníky nad sebou se sjednotí.
    const lower = { outer: [v(0, 0, 0), v(6000, 0, 0), v(6000, 0, 1500), v(0, 0, 1500)] };
    const upper = { outer: [v(0, 0, 1500), v(6000, 0, 1500), v(6000, 0, 3000), v(0, 0, 3000)] };
    const segs = segments(
      patternLines3d([lower, upper], () => ({ pattern: pattern('hatch.plech-falc-500') })),
    );
    const xs = [...new Set(segs.map(([a]) => Math.round(a!.x)))].sort((a, b) => a - b);
    expect(xs.filter((x) => x > 0 && x < 6000)).toEqual([
      500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500,
    ]);
    expect(
      segs.every(
        ([a, b]) => Math.abs(a!.y + PATTERN_OFFSET_3D) < 1e-6 && Math.abs(b!.y + PATTERN_OFFSET_3D) < 1e-6,
      ),
    ).toBe(true);
    expect(segs.every(([a, b]) => Math.abs(a!.x - b!.x) < 1e-6)).toBe(true);
  });

  it('plocha natočená dolů (podhled) se nešrafuje; vodorovná plocha shora ano, 2 mm nad lícem', () => {
    const down = { outer: [v(0, 0, 0), v(0, 1000, 0), v(1000, 1000, 0), v(1000, 0, 0)] };
    expect(patternLines3d([down], () => ({ pattern: pattern('hatch.dlazba-600') }))).toEqual([]);
    const up = { outer: [v(0, 0, 500), v(3000, 0, 500), v(3000, 1200, 500), v(0, 1200, 500)] };
    const segs = segments(patternLines3d([up], () => ({ pattern: pattern('hatch.dlazba-600') })));
    expect(segs.length).toBeGreaterThan(0);
    expect(segs.every(([a]) => Math.abs(a!.z - 500 - PATTERN_OFFSET_3D) < 1e-6)).toBe(true);
  });

  it('šikmá rovina 35° (střecha k jihu): řady tašek leží v rovině, vodorovně podél okapu', () => {
    const t = Math.tan((35 * Math.PI) / 180);
    const roof = { outer: [v(0, 0, 0), v(6000, 0, 0), v(6000, 3000, 3000 * t), v(0, 3000, 3000 * t)] };
    const segs = segments(patternLines3d([roof], () => ({ pattern: pattern('hatch.taska') })));
    expect(segs.length).toBeGreaterThan(0);
    const rows = segs.filter(([a, b]) => Math.abs(a!.z - b!.z) < 1e-6);
    expect(rows.length).toBeGreaterThan(0);
    // Body leží 2 mm nad rovinou z = y · tg 35°, měřeno po normále.
    const n = { y: -Math.sin((35 * Math.PI) / 180), z: Math.cos((35 * Math.PI) / 180) };
    expect(segs.every(([a]) => Math.abs((a!.z - a!.y * t) * n.z - PATTERN_OFFSET_3D) < 1e-3)).toBe(true);
  });
});
