// Číslo hrany po změně obrysu: kóta zůstane na téže hraně i tam, kde se hrany liší jen poloměrem.
import { expect, it } from 'vitest';
import type { Path } from '../geometry/index.ts';
import { remapEdge, type DimOutline } from './outline-remap.ts';

const Q = Math.tan(Math.PI / 8);
const at = (r: number, deg: number) => ({
  x: r * Math.cos((deg * Math.PI) / 180),
  y: r * Math.sin((deg * Math.PI) / 180),
});
const arc = (r: number, a: number, b: number): Path => ({
  ...{ kind: 'arc', start: at(r, a), end: at(r, b) },
  bulge: (Math.sign(b - a) * Math.tan((Math.abs(b - a) * Math.PI) / 720)) as number,
});
const outline = (edges: Path[]): DimOutline => ({ edges, points: edges.map((e) => e.start) });

it('revize 28-2: po zrušení vnitřního oblouku zůstane kóta na vnějším soustředném, i když se zkrátil', () => {
  const [inner, outer] = [arc(1000, 0, 90), arc(1200, 0, 90)];
  expect(inner.kind === 'arc' && inner.bulge).toBeCloseTo(Q, 9);
  const before = outline([inner, outer]);
  const after = outline([arc(1200, 0, 60)]);
  expect(remapEdge(before, after, 1)).toBe(0);
  // Zrušený oblouk se na jiný poloměr nepřevěsí.
  expect(remapEdge(before, after, 0)).toBeNull();
});
