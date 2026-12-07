// Dotazy výkresu schodiště (K5): kótovatelné hrany schodiště (pro ruční kóty dimension.create s odkazem
// `stair`) a anotace navázané na schodiště (kóty, výškové kóty podest, řezy schodištěm) – AI z nich vidí, co
// už na výkrese je, a nevkládá kóty dvakrát.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { isOutlineRef } from '../dimension/types.ts';
import { dist } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { stairDimEdges } from '../stair/dim-edges.ts';
import { stairMarkHandles } from '../stair/plan-mark-handles.ts';
import { defineQuery } from './types.ts';

const ROLE_NAMES = {
  start: 'nástupní hrana ramene',
  end: 'výstupní hrana ramene',
  left: 'levý okraj ramene',
  right: 'pravý okraj ramene',
  landing: 'hrana podesty',
} as const;

const round = (v: number) => Math.round(v * 10) / 10;

export const stairDrawing = defineQuery<{ stairId: string; viewId?: string }, unknown>({
  name: 'stair.drawing',
  label: 'Výkres schodiště – hrany a anotace',
  description:
    'Pro schodiště stairId vrátí edges = kótovatelné hrany (edge = číslo pro odkaz kóty { outline: "stair", ' +
    'ownerId: stairId, edge }, zone, role nástupní / výstupní / levý / pravý okraj ramene / hrana podesty, ' +
    'start, end, length) a co už na výkrese je: dimensions (kóty na hrany schodiště: id, locked), levels ' +
    '(výškové kóty podest v půdorysu i v řezu: id, kde, zone, rough) a sections (řezy, ve kterých jsou ' +
    'výškové kóty schodiště), planMark = ruční úprava zlomu a popisu (stair.setPlanMark) nebo null; s viewId ' +
    'i handles = kde v pohledu leží popisy ramen (run, at) a čára zlomu (a, b, step). Kóty vloží ' +
    'stair.dimension, řez stair.section.',
  group: 'Schodiště',
  params: S.object({ stairId: S.id, viewId: S.id }, ['stairId']),
  run(m: Model, p) {
    const s = m.stairs[p.stairId] ?? fail('not-found', `Schodiště ${p.stairId} neexistuje (stair.list)`);
    const edges = stairDimEdges(m, s).map((e) => ({
      edge: e.edge,
      zone: e.zone,
      role: ROLE_NAMES[e.role],
      start: { x: round(e.start.x), y: round(e.start.y) },
      end: { x: round(e.end.x), y: round(e.end.y) },
      length: round(dist(e.start, e.end)),
    }));
    const mine = (r: { kind: string; stairId?: string }) => r.kind === 'stair' && r.stairId === s.id;
    const dimensions = Object.values(m.dimensions)
      .filter((d) => d.kind === 'linear' && d.refs.some((r) => isOutlineRef(r) && r.ownerId === s.id))
      .map((d) => ({ id: d.id, locked: d.locked }));
    const levels = [
      ...Object.values(m.planLevelDims).map((d) => ({ d, where: `půdorys ${d.storeyId}` })),
      ...Object.values(m.levelDims).map((d) => ({ d, where: `řez ${d.sectionId}` })),
    ]
      .filter((x) => mine(x.d.ref))
      .map(({ d, where }) => ({
        id: d.id,
        where,
        zone: d.ref.kind === 'stair' ? d.ref.zone : null,
        rough: d.ref.kind === 'stair' && d.ref.rough === true,
      }));
    const sections = [
      ...new Set(
        Object.values(m.levelDims)
          .filter((d) => mine(d.ref))
          .map((d) => d.sectionId),
      ),
    ].map((id) => ({ id, name: m.sections[id]?.name ?? id }));
    const view = p.viewId ? (m.views[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`)) : null;
    const handles = view ? stairMarkHandles(m, s, view) : undefined;
    return { edges, dimensions, levels, sections, planMark: s.planMark ?? null, ...(view && { handles }) };
  },
});
