// Příkazy tvaru hran podhledu (P4): čelo mezi dvěma výškami (celá hranice, nebo jeden úsek) a ukončení u stěny.
import { withEdges } from '../../ceiling/edge-carry.ts';
import { ceilingRuns } from '../../ceiling/edges.ts';
import { isPair, upperKey, USE_REACH } from '../../ceiling/edge-use.ts';
import { solvedCeiling, type CeilingSolved } from '../../ceiling/solve.ts';
import { toSegment } from '../../ceiling/segments.ts';
import type { Ceiling, CeilingEdgeUse, CeilingWallUse } from '../../ceiling/types.ts';
import { wallSides } from '../../ceiling/walls.ts';
import type { FaceSide } from '../../covering/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { EDGE_SCHEMA, ensureEdgeType, WALL_EDGE_SCHEMA } from './edge-shared.ts';
import { solvedOf } from './level-shared.ts';
import { GROUP, putCeilings } from './shared.ts';

interface EdgeParams {
  ceilingId: Id;
  a: Id;
  b?: Id;
  edge: string;
  at?: Vec2;
}

/** Hranice podhledu, kterých se volba týká: jedna dvojice, nebo všechny kolem úrovně. */
function pairsOf(m: Model, s: CeilingSolved, p: EdgeParams): [Id, Id][] {
  const all = new Map<string, [Id, Id]>();
  for (const r of ceilingRuns(m, s)) {
    if (r.place === 'wall' || r.wall) continue;
    const pair: [Id, Id] = [r.levelId, upperKey(s.ceiling.id, r.upper)];
    const fits = p.b === undefined ? pair.includes(p.a) : isPair({ a: p.a, b: p.b }, ...pair);
    if (fits) all.set(pair.join('|'), pair);
  }
  if (!all.size) fail('invalid', 'Mezi těmito úrovněmi žádná hrana není (ceiling.get, edges)');
  return [...all.values()];
}

/** Leží u bodu úsek hranice? */
function checkAt(m: Model, s: CeilingSolved, pairs: readonly [Id, Id][], at: Vec2) {
  const near = ceilingRuns(m, s)
    .filter((r) => r.place === 'edge' && !r.wall)
    .filter((r) =>
      pairs.some((q) => isPair({ a: q[0], b: q[1] }, r.levelId, upperKey(s.ceiling.id, r.upper))),
    )
    .some((r) => r.edges.some((e) => toSegment(at, [e.a, e.b]) <= USE_REACH));
  if (!near) fail('invalid', 'U bodu at žádný úsek této hrany není');
}

/** Úsek, na kterém bod leží: jeho dosavadní výjimka se novou nahradí. */
function sameRun(m: Model, s: CeilingSolved, u: CeilingEdgeUse, at: Vec2): boolean {
  if (!u.at) return false;
  const own = u.at;
  const runs = ceilingRuns(m, s).filter(
    (r) => r.place === 'edge' && isPair(u, r.levelId, upperKey(s.ceiling.id, r.upper)),
  );
  const nearest = (p: Vec2) =>
    runs
      .map((r) => ({ r, d: Math.min(...r.edges.map((e) => toSegment(p, [e.a, e.b]))) }))
      .sort((x, y) => x.d - y.d)[0]?.r;
  return nearest(own) === nearest(at);
}

export const ceilingSetEdge = defineCommand<EdgeParams>({
  name: 'ceiling.setEdge',
  label: 'Tvar hrany podhledu',
  description:
    'Dá hraně mezi dvěma výškami tvar: rovné čelo, LED kaslík, plovoucí hrana, LED v hraně, šikmé, oblé, dva schody ' +
    'nebo vlastní profil. a, b = úrovně z ceiling.get (edges: lower a upper; base = základní, free = volný okraj ke ' +
    'stropu, next = sousední podhled), na pořadí nezáleží; bez b všechny hrany kolem úrovně a. Bez at platí pro ' +
    'celou hranici, at {x, y} = jen úsek mezi rohy, který leží u bodu. Míry mění ceilingEdgeType.update. Ostrůvek ' +
    's krčkem a LED dokola = úroveň s radius a tvarem led.',
  group: GROUP,
  examples: [
    { ceilingId: 'CEILING_ID', a: 'LEVEL_ID', b: 'base', edge: 'led' },
    { ceilingId: 'CEILING_ID', a: 'LEVEL_ID', b: 'base', edge: 'sloped', at: { x: 1900, y: 1850 } },
  ],
  params: S.object(
    {
      ceilingId: S.id,
      a: { type: 'string', description: 'úroveň na jedné straně hrany' },
      b: { type: 'string', description: 'druhá strana: úroveň, base, free nebo next' },
      edge: EDGE_SCHEMA,
      at: { ...S.point, description: 'bod u úseku, kterého se změna týká (mm)' },
    },
    ['ceilingId', 'a', 'edge'],
  ),
  run(model, p, ctx) {
    const s = solvedOf(model, p.ceilingId);
    const pairs = pairsOf(model, s, p);
    if (p.at) checkAt(model, s, pairs, p.at);
    const t = ensureEdgeType(model, p.edge, ctx.newId, false);
    const old = s.ceiling.edges ?? [];
    const touched = (u: CeilingEdgeUse) => pairs.some(([a, b]) => isPair(u, a, b));
    const at = p.at;
    const kept = old.filter((u) => !touched(u) || (at && !sameRun(model, s, u, at)));
    // Rovné čelo celé hranice je výchozí stav, neukládá se.
    const plain = !at && p.edge === 'straight';
    const added = plain ? [] : pairs.map(([a, b]) => ({ a, b, edgeTypeId: t.type.id, ...(at && { at }) }));
    return { model: putCeilings(plain ? model : t.model, [withEdges(s.ceiling, [...kept, ...added])]) };
  },
});

/** Podhled s jinými ukončeními u stěn; prázdný seznam se neukládá. */
export function withWallEdges(c: Ceiling, uses: readonly CeilingWallUse[]): Ceiling {
  const { wallEdges: _old, ...rest } = c;
  return uses.length ? { ...rest, wallEdges: uses } : rest;
}

export const ceilingSetWallEdge = defineCommand<{
  ceilingId: Id;
  wallId?: Id;
  side?: FaceSide;
  edge: string;
}>({
  name: 'ceiling.setWallEdge',
  label: 'Ukončení podhledu u stěny',
  description:
    'Dá podhledu ukončení u stěny: ke stěně zatmelené, stínová spára, záclonový kaslík, záclony a LED, LED u stěny ' +
    'nebo štuková lišta. wallId = jen tato stěna místnosti (side = jen její strana), bez wallId všechny stěny a ' +
    'výjimky zmizí. Záclonový kaslík a LED u stěny podhled o svou šířku zkrátí, kaslík jde se stěnou.',
  group: GROUP,
  examples: [
    { ceilingId: 'CEILING_ID', wallId: 'WALL_ID', edge: 'curtain' },
    { ceilingId: 'CEILING_ID', edge: 'gap' },
  ],
  params: S.object(
    {
      ceilingId: S.id,
      wallId: { ...S.id, description: 'stěna místnosti; chybí = všechny stěny' },
      side: S.enumOf(['ref', 'opp', 'start', 'end'], 'jen jedna strana stěny, která má v místnosti obě'),
      edge: WALL_EDGE_SCHEMA,
    },
    ['ceilingId', 'edge'],
  ),
  run(model, p, ctx) {
    const s = solvedOf(model, p.ceilingId);
    const c = s.ceiling;
    const sides = wallSides(model, s.room).filter((w) => w.wallId === p.wallId);
    if (p.wallId && !sides.some((w) => !p.side || w.side === p.side))
      fail('invalid', 'Tahle stěna místnost s podhledem neohraničuje');
    const t = ensureEdgeType(model, p.edge, ctx.newId, true);
    // Strana se ukládá jen u stěny, kterou má místnost z obou stran (volně stojící).
    const side = sides.some((w) => w.side !== p.side) ? p.side : undefined;
    const old = p.wallId ? (c.wallEdges ?? []) : [];
    const kept = old.filter((u) => u.wallId !== p.wallId || (side && u.side !== side));
    // Zatmelení je výchozí; uloží se, jen když by jinak platila volba všech stěn nebo celé stěny.
    const rest = kept.some((u) => u.wallId === null || u.wallId === p.wallId);
    const plain = p.edge === 'fixed' && !rest;
    const use = { wallId: p.wallId ?? null, ...(side && { side }), edgeTypeId: t.type.id };
    const next = withWallEdges(c, plain ? kept : [...kept, use]);
    const m = putCeilings(plain ? model : t.model, [next]);
    if (!solvedCeiling(m, c.id)?.boards.length) fail('invalid', 'Kaslík je širší než podhled, zmenšete ho');
    return { model: m };
  },
});
