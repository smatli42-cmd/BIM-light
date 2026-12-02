// Schodiště ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie):
// posune / zobrazí se zadaná čára; zrcadlení prohodí polohu čáry vlevo ↔ vpravo. Otvory ve stropě
// se po příkazu přepočítají samy (stair/follow.ts). Svislý posun schodiště nemění (výška je z podlaží).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fail } from '../commands/types.ts';
import { resolveHeight } from '../model/height.ts';
import type { Stair } from '../stair/types.ts';
import { copyStairRailings, mapSeg, putRailings } from './movers-railing.ts';
import { mapPt, swapLR, type Shaper } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const stairOf = (m: Model, id: Id): Stair =>
  m.stairs?.[id] ?? fail('not-found', `Schodiště ${id} neexistuje`);
const put = (m: Model, list: readonly Stair[]): Model => ({
  ...m,
  stairs: { ...m.stairs, ...Object.fromEntries(list.map((s) => [s.id, s])) },
});
const moved = (s: Stair, v: Vec3): Stair => ({
  ...s,
  points: s.points.map((p) => ({ x: p.x + v.x, y: p.y + v.y })),
});

export const stairMover: Mover = {
  key: 'stairIds',
  label: 'schodiště',
  move: (model, ids, v) =>
    put(
      model,
      ids.map((id) => moved(stairOf(model, id), v)),
    ),
  copy(model, ids, vs, ctx, maps: CopyMaps) {
    const copies = vs.flatMap((v, i) =>
      ids.map((id) => {
        const c = { ...moved(stairOf(model, id), v), id: ctx.newId() };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    const r = copyStairRailings(put(model, copies), maps, ctx.newId);
    return { model: r.model, created: [...copies.map((c) => c.id), ...r.created] };
  },
  grips(model, id) {
    const s = stairOf(model, id);
    const z = resolveHeight(model, s.height).bottom;
    return s.points.map((p) => ({ x: p.x, y: p.y, z }));
  },
};

/** Zábradlí na schodištích ids: při zrcadlení se prohodí strana (trasa jde za schodištěm sama). */
const mirrorRailings = (m: Model, ids: readonly Id[], t: Parameters<typeof mapSeg>[1]): Model =>
  putRailings(
    m,
    Object.values(m.railings ?? {})
      .filter((r) => r.segments.some((s) => s.kind === 'stair' && ids.includes(s.stairId)))
      .map((r) => ({
        ...r,
        segments: r.segments.map((s) => (s.kind === 'stair' && ids.includes(s.stairId) ? mapSeg(s, t) : s)),
      })),
  );

export const stairShaper: Shaper = {
  key: 'stairIds',
  transform: (model, ids, t) =>
    mirrorRailings(
      put(
        model,
        ids.map((id) => {
          const s = stairOf(model, id);
          return { ...s, points: s.points.map((p) => mapPt(t, p)), lineAt: swapLR(t, s.lineAt) };
        }),
      ),
      ids,
      t,
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        const s = stairOf(model, id);
        const c: Stair = {
          ...s,
          id: ctx.newId(),
          points: s.points.map((p) => mapPt(t, p)),
          lineAt: swapLR(t, s.lineAt),
        };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    const r = copyStairRailings(put(model, copies), maps, ctx.newId, (s, i) =>
      s.kind === 'stair' && ts[i] ? mapSeg(s, ts[i]) : s,
    );
    return { model: r.model, created: [...copies.map((c) => c.id), ...r.created] };
  },
};
