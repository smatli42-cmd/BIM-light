// Deska na smyčce stěn (D2, slab.create walls a slab.linkWalls): hrany navázané na vnitřní stranu stěn bez
// ohledu na toleranci dotyku (návrh deska-sleduje-stěny 3.4); obrys spočítá stejný výpočet jako přepočet.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { shapeFromEdges } from '../../slab/edge-link.ts';
import { edgePath } from '../../slab/edge-path.ts';
import { loopLinks, type WallBoundary } from '../../slab/from-walls.ts';
import type { Slab } from '../../slab/types.ts';
import { fail } from '../types.ts';

export function slabOnWalls(model: Model, s: Slab, wallIds: readonly Id[], boundary: WallBoundary): Slab {
  let links;
  try {
    links = loopLinks(model, wallIds, boundary);
  } catch (e) {
    return fail('invalid', e instanceof Error ? e.message : String(e));
  }
  const hint = links.map((l) => edgePath(model, l)?.start ?? { x: 0, y: 0 });
  const sh = shapeFromEdges(
    model,
    hint,
    links.map((link) => ({ link })),
  );
  if (!sh) return fail('invalid', 'Ze stěn nejde sestavit uzavřený obrys');
  const { link: _room, holes: _h, ...rest } = s;
  return { ...rest, outline: sh.outline, edges: sh.edges };
}
