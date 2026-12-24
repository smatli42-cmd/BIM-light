// Příkazy vazeb hran desky na stěny (návrh deska-sleduje-stěny 3.2 body 4 a 6, 3.4): znovu najít dotyky
// (slab.linkByContact) a navázat / odpojit jednu hranu (slab.setEdgeLink). Odpojená hrana je zamčená
// (základ 16) – dotyk ji znovu nenaváže, dokud ji uživatel nenaváže sám.
import { arcData, dot, leftNormal, mid, mul, norm, sub, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { pruneOutlineDimensions } from '../../dimension/outline-ref.ts';
import { segmentHits } from '../../slab/contact.ts';
import { relinkByContact } from '../../slab/contact-edges.ts';
import { shapeFromEdges } from '../../slab/edge-link.ts';
import { detachedSegments, edgeStarts } from '../../slab/edge-path.ts';
import { allSlabs } from '../../slab/queries.ts';
import { type Slab, type SlabEdge, type SlabEdgeLink, type SlabEdgeReference } from '../../slab/types.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { EDGE_LINE_SCHEMA, slabOf } from './shared.ts';

export const slabLinkByContact = defineCommand<{ slabIds?: Id[]; storeyId?: Id }>({
  name: 'slab.linkByContact',
  label: 'Navázat desky dotykem',
  description:
    'Znovu najde dotyky hran desek se stěnami a hrany, které se stěny dotýkají, naváže (odpojené hrany ' +
    'nechá odpojené, deska vázaná na místnost zůstane). slabIds = jen tyto desky, storeyId = desky podlaží, ' +
    'bez obou = všechny desky projektu. Obrys se nemění.',
  group: 'Deska',
  params: S.object({ slabIds: { type: 'array', items: S.id }, storeyId: S.id }, []),
  run(model, p) {
    const targets = p.slabIds
      ? p.slabIds.map((id) => slabOf(model, id))
      : allSlabs(model).filter((s) => !p.storeyId || s.storeyId === p.storeyId);
    return {
      model: putElements(
        model,
        targets.map((s) => relinkByContact(model, s, detachedSegments(s), new Set())),
      ),
    };
  },
});

/** Strana stěny, na které leží deska, podle směru hrany P→Q (obrys proti směru hodin, deska vlevo). */
function sideOf(wall: Wall, p: Vec2, q: Vec2): 1 | -1 {
  const path = wall.path;
  let tangent = norm(sub(path.end, path.start));
  if (path.kind === 'arc' && Math.abs(path.bulge) > 1e-9) {
    const a = arcData(path);
    const radial = norm(sub(mid(p, q), a.center));
    tangent = a.sweep > 0 ? leftNormal(radial) : mul(leftNormal(radial), -1);
  }
  return dot(sub(q, p), tangent) >= 0 ? 1 : -1;
}

/** Deska s hranami (vazba na místnost se nahradí vazbami hran podle dotyku). */
function withEdges(model: Model, s: Slab): Slab {
  if (!s.link && s.edges) return s;
  const { link: _l, ...rest } = s;
  return relinkByContact(model, rest, []);
}

interface SetEdgeLinkParams {
  slabId: Id;
  edge: number;
  wallId: Id | null;
  reference?: SlabEdgeReference;
  offset?: number;
}

/**
 * Vazba hrany na stěnu: reference a odsazení zadané, jinak z dotyku (výchozí vnitřní líc bez odsazení). Hrana,
 * která stěnu už nese (změna reference / odsazení), si nechá všechny své stěny a stranu.
 */
function edgeLinkTo(model: Model, s: Slab, wall: Wall, p: SetEdgeLinkParams): SlabEdgeLink {
  const old = s.edges?.[p.edge]?.link;
  if (old?.wallIds.includes(wall.id)) {
    const reference = p.reference ?? old.reference;
    return { ...old, reference, offset: p.offset ?? (reference === old.reference ? old.offset : 0) };
  }
  const k = edgeStarts(s.edges ?? [])[p.edge] as number;
  const [a, b] = [s.outline[k] as Vec2, s.outline[(k + 1) % s.outline.length] as Vec2];
  const hit = segmentHits(model, s, [{ wall, below: false }], a, b)[0];
  const reference = p.reference ?? hit?.link.reference ?? 'face';
  const offset = p.offset ?? (hit?.link.reference === reference ? hit.link.offset : 0);
  return { wallIds: [wall.id], reference, offset, side: hit?.link.side ?? sideOf(wall, a, b) };
}

export const slabSetEdgeLink = defineCommand<SetEdgeLinkParams>({
  name: 'slab.setEdgeLink',
  label: 'Vazba hrany desky',
  description:
    'Naváže hranu desky (edge = index hrany podle dotazu slab.edges) na stěnu wallId, nebo ji odpojí ' +
    '(wallId null – odpojená hrana je zamčená, dotyk ji znovu nenaváže). reference = čára stěny vůči desce ' +
    '(face vnitřní líc, core hranice jádra, axis osa, outerCore, outerFace vnější líc), offset = odsazení ' +
    'v mm směrem do desky; bez nich se vezmou z dotyku, jinak vnitřní líc bez odsazení. U hrany, která tu ' +
    'stěnu už sleduje, takto měníte referenci nebo odsazení: co nezadáte, zůstane – jen změna reference bez ' +
    'offset odsazení vynuluje (hrana sedne přesně na zvolenou čáru). Hrana se přesune na čáru stěny a ' +
    'sousední hrany se protnou. Deska vázaná na místnost dostane vazby hran podle dotyku.',
  group: 'Deska',
  params: S.object(
    {
      slabId: S.id,
      edge: { type: 'integer', minimum: 0, description: 'index hrany (slab.edges)' },
      wallId: { oneOf: [S.id, { type: 'null' }], description: 'stěna; null = odpojit hranu' },
      ...EDGE_LINE_SCHEMA,
    },
    ['slabId', 'edge', 'wallId'],
  ),
  run(model, p) {
    const s = withEdges(model, slabOf(model, p.slabId));
    const edges = [...(s.edges ?? [])];
    const e = edges[p.edge] ?? fail('invalid', `Deska má jen ${edges.length} hran`);
    const seg = e.segments ? { segments: e.segments } : {};
    if (p.wallId === null) {
      // Odpojený oblouk se rozpadne na úsečky obrysu: volná hrana drží jen svou přímku.
      edges.splice(p.edge, 1, ...Array.from({ length: e.segments ?? 1 }, () => ({ detached: true })));
      return { model: putElements(model, [{ ...s, edges }]) };
    }
    const wall = wallOf(model, p.wallId);
    edges[p.edge] = { ...seg, link: edgeLinkTo(model, s, wall, p) } satisfies SlabEdge;
    const sh =
      shapeFromEdges(model, s.outline, edges) ??
      fail('invalid', 'Hranu na tuto stěnu nejde navázat – obrys desky by nešel spočítat');
    const next: Slab = { ...s, outline: sh.outline, edges: sh.edges };
    return { model: pruneOutlineDimensions(putElements(model, [next])) };
  },
});
