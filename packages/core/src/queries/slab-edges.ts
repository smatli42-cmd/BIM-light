// Dotazy na vazby hran desek (návrh deska-sleduje-stěny 3.4): co která hrana sleduje a které desky táhne
// stěna. AI z nich pozná, proč deska stěnu nesleduje (volná / odpojená hrana, obrys nejde spočítat).
import { S } from '../commands/schema.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { shapeFromEdges } from '../slab/edge-link.ts';
import { edgeStarts } from '../slab/edge-path.ts';
import { allSlabs, getSlab } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { getWall } from '../wall/queries.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Hrany desky: index, první bod obrysu, úseček, délka a co hrana sleduje. */
export function slabEdgeRows(m: Model, s: Slab) {
  if (s.link) return [];
  const edges = s.edges ?? [];
  const starts = edgeStarts(edges);
  const n = s.outline.length;
  return edges.map((e, i) => {
    const k = starts[i] as number;
    const seg = e.segments ?? 1;
    let length = 0;
    for (let j = 0; j < seg; j++)
      length += dist(s.outline[(k + j) % n] as Vec2, s.outline[(k + j + 1) % n] as Vec2);
    const base = { edge: i, from: k, segments: seg, length: r1(length) };
    if (e.link) {
      const { wallIds, reference, offset } = e.link;
      return { ...base, kind: 'wall' as const, wallIds, reference, offset: r1(offset) };
    }
    return { ...base, kind: e.detached ? ('detached' as const) : ('free' as const) };
  });
}

/** Stav vazby desky: ok, nebo cannotCompute (obrys z vazeb nejde spočítat – deska drží poslední tvar). */
export function slabLinkState(m: Model, s: Slab): 'ok' | 'cannotCompute' {
  if (s.link || !s.edges?.some((e) => e.link)) return 'ok';
  return shapeFromEdges(m, s.outline, s.edges) ? 'ok' : 'cannotCompute';
}

export const slabEdges = defineQuery<{ slabId: string }, unknown>({
  name: 'slab.edges',
  label: 'Vazby hran desky',
  description:
    'Hrany obrysu desky a co sledují: kind wall (navázaná na stěny wallIds, reference face / core / axis / ' +
    'outerCore / outerFace vůči desce, offset mm do desky), free (volná – pevné body, dotyk ji může navázat), ' +
    'detached (odpojená uživatelem – zámek). edge = index pro slab.setEdgeLink, from = první bod obrysu, ' +
    'segments = úseček (oblouk má víc). room = deska vázaná celá na místnost (hrany se z ní počítají). ' +
    'state cannotCompute = obrys z vazeb nejde spočítat, deska drží poslední tvar.',
  group: 'Deska',
  params: S.object({ slabId: S.id }, ['slabId']),
  run(m, p) {
    const s = getSlab(m, p.slabId);
    const edges = slabEdgeRows(m, s);
    return {
      slabId: s.id,
      room: s.link ? { roomId: s.link.roomId, roomNumber: m.rooms[s.link.roomId]?.number ?? '' } : null,
      state: slabLinkState(m, s),
      linked: edges.filter((e) => e.kind === 'wall').length,
      edges,
    };
  },
});

export const wallSlabs = defineQuery<{ wallId: string }, unknown>({
  name: 'wall.slabs',
  label: 'Desky na stěně',
  description:
    'Které desky stěna táhne: u každé desky indexy hran navázaných na stěnu (edges, viz slab.edges) a jejich ' +
    'reference; desky vázané na místnost se tu neuvádějí (jdou s místností, room.list).',
  group: 'Stěna',
  params: S.object({ wallId: S.id }, ['wallId']),
  run(m, p) {
    const w = getWall(m, p.wallId);
    return allSlabs(m).flatMap((s) => {
      const rows = slabEdgeRows(m, s).filter((e) => e.kind === 'wall' && e.wallIds.includes(w.id));
      if (!rows.length) return [];
      return [
        {
          slabId: s.id,
          storeyId: s.storeyId,
          slabFunction: s.slabFunction,
          edges: rows.map((e) => ({ edge: e.edge, reference: e.kind === 'wall' ? e.reference : null })),
        },
      ];
    });
  },
});
