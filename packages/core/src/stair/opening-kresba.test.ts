// Otvor ve stropě nad schodištěm – opravy, které mění kresbu (docs/revize/2026-12-24-data-ai.md RD-76, RD-86).
import { describe, expect, it } from 'vitest';
import { signedArea } from '../slab/geometry.ts';
import { stairHoles } from './opening.ts';
import { house, vec } from './test-house.ts';

/** Otvory nad schodištěm předvolby `shape` natočeným o `angleDeg`. */
function holes(shape: string, p: Record<string, unknown>, angleDeg: number, half = 8000) {
  const e = house();
  e.slab(vec(-half, -half), vec(half, half));
  const id = e.preset(shape, p);
  if (angleDeg) e.call('selection.transform', { stairIds: [id], rotate: { center: vec(0, 0), angleDeg } });
  return stairHoles(e.model(), id);
}

describe('revize 2026-12-24 RD-76: otvor ve stropě nad točitým schodištěm', () => {
  it.each([270, 360, 450])(
    'RD-76: vřetenové o %s° má v každém natočení jeden otvor stejné plochy',
    (sweep) => {
      const area = (a: number) =>
        holes('spiral', { sweep }, a).map((o) => Math.round(Math.abs(signedArea(o.outline)) / 1e4));
      const first = area(0);
      expect(first).toHaveLength(1);
      for (const a of [17, 30, 45, 73, 90, 211]) expect(area(a)).toEqual(first);
    },
  );
});

describe('revize 2026-12-24 RD-86: strop, kterého se schodiště jen dotýká', () => {
  it('RD-86: strop začínající přesně na konci přímého ramene nemá otvor v žádném natočení', () => {
    for (const angleDeg of [0, 17, 30, 45, 73, 90, 180, 211, 270]) {
      const e = house();
      const id = e.preset('straight');
      const last = e.geo(id).layout.treads.at(-1)!.outline;
      const x = Math.max(...last.map((p) => p.x));
      const slabId = e.slab(vec(x, -3000), vec(x + 4000, 3000));
      const rotate = { center: vec(0, 0), angleDeg };
      if (angleDeg) e.call('selection.transform', { stairIds: [id], slabIds: [slabId], rotate });
      expect([angleDeg, stairHoles(e.model(), id)]).toEqual([angleDeg, []]);
    }
  });
});
