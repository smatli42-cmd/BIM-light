// Posunovač a tvarovač vpusti (klíč výběru drainIds): bod v desce ploché střechy. Vpusť vybrané desky veze deska;
// samostatně posunutá, otočená i zkopírovaná vpusť musí zůstat uvnitř své desky.
import { drainOf, inside } from '../commands/flat-roof/drainage.ts';
import { slabOf } from '../commands/slab/shared.ts';
import type { CommandContext } from '../commands/types.ts';
import type { Drain } from '../flat-roof/types.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDrains } from '../model/update.ts';
import { followsWalls } from '../slab/edge-path.ts';
import { mapPt, type Shaper } from './similar.ts';
import { flat, has, type CopyMaps, type CopyOut, type Mover, type SelectionIds } from './types.ts';

type MapPoint = (p: Vec2) => Vec2;

/** Bez vpustí, které veze vybraná deska; deska navázaná na nevybrané stěny sama stojí a vpusť neveze. */
function free(m: Model, ids: readonly Id[], sel: SelectionIds): Drain[] {
  const walls = new Set(sel.wallIds ?? []);
  const carried = (d: Drain) => has(sel.slabIds, d.hostId) && !followsWalls(slabOf(m, d.hostId), walls);
  return ids.map((id) => drainOf(m, id)).filter((d) => !carried(d));
}

/** Kopie desky dostane kopie svých vpustí vždy. */
const alone = (m: Model, ids: readonly Id[], sel: SelectionIds): Drain[] =>
  ids.map((id) => drainOf(m, id)).filter((d) => !has(sel.slabIds, d.hostId));

const placed = (m: Model, d: Drain, f: MapPoint): Drain => ({
  ...d,
  point: inside(slabOf(m, d.hostId), f(d.point)),
});

function copies(
  m: Model,
  list: readonly Drain[],
  fs: readonly MapPoint[],
  ctx: CommandContext,
  maps: CopyMaps,
): CopyOut {
  const made = fs.flatMap((f, i) =>
    list.map((d) => {
      const c = { ...placed(m, d, f), id: ctx.newId() };
      maps[i]?.set(d.id, c.id);
      return c;
    }),
  );
  return { model: putDrains(m, made), created: made.map((d) => d.id) };
}

export const drainMover: Mover = {
  key: 'drainIds',
  label: 'vpusti',
  move: (model, ids, v, _ctx, sel) =>
    putDrains(
      model,
      free(model, ids, sel).map((d) => placed(model, d, (p) => add(p, flat(v)))),
    ),
  copy: (model, ids, vs, ctx, maps, sel) =>
    copies(
      model,
      alone(model, ids, sel),
      vs.map((v) => (p: Vec2) => add(p, flat(v))),
      ctx,
      maps,
    ),
  grips: (model, id) => [{ ...drainOf(model, id).point, z: 0 }],
};

export const drainShaper: Shaper = {
  key: 'drainIds',
  transform: (model, ids, t, _ctx, sel) =>
    putDrains(
      model,
      free(model, ids, sel).map((d) => placed(model, d, (p) => mapPt(t, p))),
    ),
  copy: (model, ids, ts, ctx, maps, sel) =>
    copies(
      model,
      alone(model, ids, sel),
      ts.map((t) => (p: Vec2) => mapPt(t, p)),
      ctx,
      maps,
    ),
};
