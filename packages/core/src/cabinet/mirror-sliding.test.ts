// Posuvná křídla zrcadlené skříně (docs/revize/2026-12-24-data-ai.md RD-110).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { isSlideWing, wingIndex } from './sliding.ts';
import type { Cabinet } from './types.ts';

describe('revize 2026-12-24 RD-110: zrcadlená skříň s posuvnými dveřmi', () => {
  it.each([2, 3])('RD-110: u %s křídel zůstane každé křídlo týmž dílcem na své straně', (leaves) => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 2400, height: 2400, depth: 600, plinth: 0 },
    }) as [string];
    f.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves } });
    const wings = () =>
      (f.model.cabinets[id] as Cabinet).boards
        .filter(isSlideWing)
        .sort((a, b) => wingIndex(a) - wingIndex(b))
        .map((b) => ({ id: b.id, name: b.name, x: b.x }));
    const was = wings();
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    const now = wings();
    expect(now.map((w) => w.id)).toEqual(was.map((w) => w.id).reverse());
    expect(now.map((w) => [w.name, w.x])).toEqual(was.map((w) => [w.name, w.x]));
  });
});
