// Čárová kresba 3D těles: viditelné hrany a obrysy bez skrytých čar (3D pohled na výkrese).
import { chainLines, type Chain } from './chain-lines.ts';
import { mergeCollinear } from './merge-lines.ts';
import { ownerOf } from './owner.ts';
import type { LineScene, VisibleLine } from './types.ts';
import { lineField, visibleLines, type LineField } from './visible-lines.ts';

export { projectorOf } from './projector.ts';
export { soupBox } from './grid.ts';
export { buildSoup } from './soup.ts';
export { visibleRegions } from './regions.ts';
export { lineField, type LineField } from './visible-lines.ts';
export type { Chain } from './chain-lines.ts';
export type * from './types.ts';

/** Viditelné čáry scény spojené do lomených čar. */
export function lineChains(
  scene: LineScene,
  styleOf: (v: VisibleLine) => string,
  field: LineField = lineField(scene),
): Chain[] {
  const lines = mergeCollinear(visibleLines(field), scene.unit);
  return chainLines(lines, scene.unit, styleOf, (v) => ownerOf(scene, v.body));
}
