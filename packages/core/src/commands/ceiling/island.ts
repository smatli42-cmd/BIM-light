// Příkazy ostrůvku s LED: celý ostrůvek najednou ze šesti čísel, položený pod holý strop i pod podhled místnosti, a změna
// těch čísel na jednom místě. Skládají stávající příkazy, takže výsledek jde dál upravovat jako kreslený rukou.
import {
  ISLAND_DEFAULTS,
  ISLAND_KEYS,
  ISLAND_LIMITS,
  islandOf,
  islandProblem,
  islandRoom,
  type Island,
  type IslandSizes,
} from '../../ceiling/island.ts';
import { hangsFrom, islandCenter, islandHost, keptInside, meetsIsland } from '../../ceiling/island-place.ts';
import { EDGE_KINDS } from '../../ceiling/edge-types.ts';
import { boxOf, boxPoints, type LevelBox } from '../../ceiling/level-box.ts';
import { center as centerOf } from '../../ceiling/level-snap.ts';
import { insidePolys } from '../../ceiling/segments.ts';
import { roomPolys } from '../../ceiling/solve.ts';
import { BASE_LEVEL, FREE_EDGE } from '../../ceiling/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import type { Room } from '../../room/types.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { ownBase } from './base-level.ts';
import { ceilingCreate } from './create.ts';
import { ceilingSetEdge } from './edge.ts';
import { edgeRef } from './edge-ref.ts';
import { edgeTypeUpdate } from './edge-type.ts';
import { ceilingSetOutline, ceilingUpdate } from './edit.ts';
import { checkWhole } from './island-edge.ts';
import { ceilingAddLevel } from './level.ts';
import { ceilingUpdateLevel } from './level-edit.ts';
import { solvedOf } from './level-shared.ts';
import { GROUP, TYPE_SCHEMA } from './shared.ts';

const NAME = 'Ostrůvek s LED';

const SIZES_SCHEMA = {
  width: S.number('šířka tělesa ve směru x (mm)'),
  depth: S.number('hloubka tělesa ve směru y (mm)'),
  body: S.number('výška tělesa (mm)'),
  gap: S.number('mezera nad tělesem ke stropu nebo k podhledu, kterou světlo vychází (mm)'),
  inset: S.number('zapuštění krčku ze všech stran proti tělesu (mm)'),
  radius: S.number('poloměr rohů tělesa (mm), 0 = ostré'),
};

/** Míry v mezích; `z` je výsledek, ne jen zadaná čísla. */
function checked(z: IslandSizes): IslandSizes {
  const problem = islandProblem(z);
  return problem ? fail('invalid', problem) : z;
}

const picked = (p: Partial<IslandSizes>): Partial<IslandSizes> =>
  Object.fromEntries(ISLAND_KEYS.flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])));

/** Tvar hrany: těleso s policí, krček a pásek na polici. */
const shapeOf = (z: IslandSizes, light = EDGE_KINDS.led.defaults.light) => ({
  ...{ name: NAME, width: z.inset, height: z.body, strip: 'shelf' as const },
  ...(light && { light }),
});

const rect = (at: Vec2, z: Pick<IslandSizes, 'width' | 'depth'>): LevelBox => ({
  ...{ x0: at.x - z.width / 2, y0: at.y - z.depth / 2 },
  ...{ x1: at.x + z.width / 2, y1: at.y + z.depth / 2 },
});

interface CreateParams extends Partial<IslandSizes> {
  roomId?: Id;
  storeyId?: Id;
  center?: Vec2;
  typeId?: string;
  status?: Status;
}

/** Podlaží a střed: zadaný, jinak nad stolem v místnosti, bez stolu uprostřed místnosti. */
function placeOf(m: Model, p: CreateParams, z: IslandSizes): { storeyId: Id; at: Vec2; room?: Room } {
  if (!p.roomId) {
    if (!p.storeyId || !p.center) return fail('invalid-params', 'Zadej roomId, nebo storeyId a center');
    return { storeyId: storeyOf(m, p.storeyId).id, at: p.center };
  }
  const room = m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
  const plan = roomPolys(m, room);
  if (!plan.length) fail('invalid', `Místnost ${room.number} není uzavřená, ostrůvek v ní nejde založit`);
  const all = boxOf(plan.flatMap((q) => q.outer));
  if (z.width > all.x1 - all.x0 || z.depth > all.y1 - all.y0)
    fail('invalid', `Ostrůvek se do místnosti ${room.number} nevejde, zmenšete šířku nebo hloubku`);
  const at = p.center ?? islandCenter(m, room, plan);
  if (!insidePolys(at, plan)) fail('invalid', `Střed ostrůvku leží mimo místnost ${room.number}`);
  return { storeyId: room.storeyId, at, room };
}

export const ceilingCreateIsland = defineCommand<CreateParams>({
  name: 'ceiling.createIsland',
  label: NAME,
  description:
    'Založí hotový ostrůvek s LED: obdélníkové těleso výšky body, nad ním mezera gap ke stropu, krček ze všech stran ' +
    'zapuštěný o inset a LED pásek dokola na vodorovné polici tělesa. Kam: roomId (nad stůl, bez stolu doprostřed), ' +
    'nebo center v mm (s roomId, nebo storeyId). Pod podhledem se zavěsí na něj jako úroveň, jinak přímo pod strop ' +
    'jako vlastní podhled. Míry potom mění ceiling.updateIsland. Vrací id úrovně, nebo id nového podhledu.',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    { roomId: 'ROOM_ID' },
    { roomId: 'ROOM_ID', width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 },
  ],
  params: S.object(
    {
      roomId: S.id,
      storeyId: S.id,
      center: S.point,
      ...SIZES_SCHEMA,
      typeId: { ...TYPE_SCHEMA, description: `${TYPE_SCHEMA.description}; chybí = podle podhledu nad ním` },
      status: S.enumOf(STATUSES, 'stav ostrůvku pod holým stropem; chybí = nový'),
    },
    [],
  ),
  run(model, p, ctx) {
    const z = checked({ ...ISLAND_DEFAULTS, ...picked(p) });
    const { storeyId, at, room } = placeOf(model, p, z);
    const typeId = p.typeId === undefined ? {} : { typeId: p.typeId };
    const { solved, plan, around } = islandHost(model, storeyId, at, room);
    const box = keptInside(plan, rect(at, z));
    if (meetsIsland(model, around, box))
      fail('invalid', 'Tady už ostrůvek je. Vyberte ho a změňte míry, nebo klikněte dál od něj.');
    const shape = { points: boxPoints(box), radius: z.radius, ...typeId };
    const e = edgeRef(model, 'led', shapeOf(z), ctx);
    if (!solved) {
      const own = { ...shape, storeyId, drop: z.body + z.gap, ...(p.status && { status: p.status }) };
      const r = ceilingCreate.run(e.model, own, ctx);
      const ceilingId = r.created?.[0] ?? '';
      checkWhole(r.model, ceilingId, BASE_LEVEL);
      const edge = { ceilingId, a: BASE_LEVEL, b: FREE_EDGE, edge: e.edge };
      return { model: ceilingSetEdge.run(r.model, edge, ctx).model, created: [ceilingId] };
    }
    const ceilingId = solved.ceiling.id;
    const height = heightAt(solved, hangsFrom(model, solved, box) - z.body - z.gap);
    const level = { ceilingId, kind: 'island' as const, name: NAME, ...shape, ...height };
    const r = ceilingAddLevel.run(e.model, level, ctx);
    const a = r.created?.[0] ?? '';
    checkWhole(r.model, ceilingId, a);
    return { model: ceilingSetEdge.run(r.model, { ceilingId, a, edge: e.edge }, ctx).model, created: [a] };
  },
});

/** Výška spodního líce zadaná stejně jako výška podhledu (od podlahy, nebo pod stropem). */
const heightAt = (s: ReturnType<typeof solvedOf>, bottom: number) =>
  s.ceiling.height.from === 'slab' ? { drop: s.structure - bottom } : { clearHeight: bottom - s.floor };

/** Tvar hrany jen tohoto ostrůvku: druh, který má i jiná hrana, se nemění, ostrůvek dostane vlastní. */
function reshapedEdge(m: Model, was: Island, z: IslandSizes, ctx: CommandContext): Model {
  if (z.body === was.body && z.inset === was.inset) return m;
  const uses = Object.values(m.ceilings)
    .flatMap((c) => c.edges ?? [])
    .filter((u) => u.edgeTypeId === was.edge.id);
  const shared = uses.some((u) => u.a !== was.levelId && u.b !== was.levelId) || usedOutside(m, was);
  if (!shared)
    return edgeTypeUpdate.run(m, { edgeTypeId: was.edge.id, width: z.inset, height: z.body }, ctx).model;
  const e = edgeRef(m, 'led', shapeOf(z, was.edge.light), ctx);
  const free = was.levelId === BASE_LEVEL ? { b: FREE_EDGE } : {};
  return ceilingSetEdge.run(e.model, { ceilingId: was.ceilingId, a: was.levelId, ...free, edge: e.edge }, ctx)
    .model;
}

const usedOutside = (m: Model, was: Island): boolean =>
  Object.values(m.ceilings).some(
    (c) => c.id !== was.ceilingId && !!c.edges?.some((u) => u.edgeTypeId === was.edge.id),
  );

export const ceilingUpdateIsland = defineCommand<
  Partial<IslandSizes> & { ceilingId: Id; levelId?: Id; center?: Vec2 }
>({
  name: 'ceiling.updateIsland',
  label: 'Míry ostrůvku s LED',
  description:
    'Změní míry ostrůvku s LED (width, depth, body, gap, inset, radius v mm); střed zůstane, od stěny se odsune, když by do ní vlezl, nebo se dá do center. Co ' +
    'není zadané, zůstane; poloměr rohu se zmenší, když se nevejde. levelId = úroveň podhledu, chybí = ostrůvek pod ' +
    'holým stropem. Současné míry vrací ceiling.get (levelList › island).',
  group: GROUP,
  examples: [{ ceilingId: 'CEILING_ID', levelId: 'LEVEL_ID', width: 1800, gap: 120 }],
  params: S.object({ ceilingId: S.id, levelId: S.id, center: S.point, ...SIZES_SCHEMA }, ['ceilingId']),
  run(model, p, ctx) {
    const s = solvedOf(model, p.ceilingId);
    const levelId = p.levelId ?? BASE_LEVEL;
    const was = islandOf(model, s, levelId) ?? fail('invalid', 'Tahle úroveň není ostrůvek s LED');
    // Přetažený pod nižší úroveň má mezeru pod mezí; nezadaná se vrátí na nejmenší.
    const next = { ...was, gap: Math.max(was.gap, ISLAND_LIMITS.gap[0]), ...picked(p) };
    if (p.radius === undefined) next.radius = Math.min(next.radius, islandRoom(next).radius);
    const z = checked(next);
    const plan = levelId === BASE_LEVEL ? ownBase(model, s).solved.plan : s.plan;
    const box = keptInside(plan, rect(p.center ?? centerOf(was.box), z));
    const above = levelId === BASE_LEVEL ? s.bottom + was.body + was.gap : hangsFrom(model, s, box, levelId);
    const height = heightAt(s, above - z.body - z.gap);
    const shape = { points: boxPoints(box), radius: z.radius };
    const { ceilingId } = p;
    let m = reshapedEdge(model, was, z, ctx);
    if (levelId !== BASE_LEVEL)
      return { model: ceilingUpdateLevel.run(m, { ceilingId, levelId, ...shape, ...height }, ctx).model };
    m = ceilingSetOutline.run(m, { ceilingId, ...shape }, ctx).model;
    return { model: ceilingUpdate.run(m, { ceilingIds: [ceilingId], ...height }, ctx).model };
  },
});
