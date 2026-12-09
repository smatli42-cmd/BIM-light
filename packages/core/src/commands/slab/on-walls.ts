// Deska na stěnách (D2, slab.create walls a slab.linkWalls): vybrané stěny smyčky (hrany navázané bez ohledu
// na toleranci dotyku, návrh deska-sleduje-stěny 3.4), nebo celý obvod prostoru u jedné stěny (3.3 bod 2).
// Obrys spočítá stejný výpočet jako přepočet po změně stěn.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { contactEdges } from '../../slab/contact-edges.ts';
import { shapeFromEdges } from '../../slab/edge-link.ts';
import { edgePath } from '../../slab/edge-path.ts';
import { loopLinks } from '../../slab/from-walls.ts';
import { normalizeOutline } from '../../slab/geometry.ts';
import type { Slab, SlabEdge, SlabEdgeReference } from '../../slab/types.ts';
import { wallLoop } from '../../slab/wall-loop.ts';
import { wallOf } from '../lookup.ts';
import { fail } from '../types.ts';

/** Na které čáře stěn hrany vedou (vůči desce) a odsazení do desky (mm). */
export interface EdgeLine {
  readonly reference?: SlabEdgeReference;
  readonly offset?: number;
}

function shaped(model: Model, s: Slab, outline: readonly Vec2[], edges: readonly SlabEdge[]): Slab {
  const sh = shapeFromEdges(model, outline, edges);
  if (!sh) return fail('invalid', 'Ze stěn nejde sestavit uzavřený obrys');
  const { link: _room, holes: _h, ...rest } = s;
  return { ...rest, outline: sh.outline, edges: sh.edges };
}

export function slabOnWalls(model: Model, s: Slab, wallIds: readonly Id[], line: EdgeLine): Slab {
  let links;
  try {
    links = loopLinks(model, wallIds, line.reference ?? 'face', line.offset ?? 0);
  } catch (e) {
    return fail('invalid', e instanceof Error ? e.message : String(e));
  }
  const hint = links.map((l) => edgePath(model, l)?.start ?? { x: 0, y: 0 });
  return shaped(
    model,
    s,
    hint,
    links.map((link) => ({ link })),
  );
}

/** Deska po celém obvodu prostoru u stěny `wallId` (strana podle bodu `point`). */
export function slabAroundWall(
  model: Model,
  s: Slab,
  wallId: Id,
  point: Vec2 | undefined,
  line: EdgeLine,
): Slab {
  const wall = wallOf(model, wallId);
  const loop =
    wallLoop(model, s.storeyId, s.status, s.variant, wall.id, point) ??
    fail('invalid', 'Stěny kolem neuzavírají prostor (obvod desky nejde najít)');
  const outline = normalizeOutline([...loop.outline]);
  const edges = contactEdges(model, s, outline, [], new Set(loop.wallIds));
  const { reference = 'face', offset = 0 } = line;
  const moved = edges.map((e) => (e.link ? { ...e, link: { ...e.link, reference, offset } } : e));
  return shaped(model, s, outline, moved);
}
