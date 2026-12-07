// Schodiště ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie):
// posune / zobrazí se stopa i zadaná čára; zrcadlení prohodí polohu čáry a okraje zón vlevo ↔ vpravo. Otvory ve stropě
// se po příkazu přepočítají samy (stair/follow.ts). Svislý posun schodiště nemění (výška je z podlaží).
// Sloupky pod podestou jdou se schodištěm (S5a); kopie konzolového se naváže na stěnu u svého okraje.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fail } from '../commands/types.ts';
import { resolveHeight } from '../model/height.ts';
import type { Vec2 } from '../geometry/index.ts';
import { mapZones } from '../stair/footprint.ts';
import { stairGeometry } from '../stair/geometry.ts';
import type { Stair } from '../stair/types.ts';
import { cantileverWall } from '../stair/wall.ts';
import { copyStairRailings, mapSeg, putRailings } from './movers-railing.ts';
import { mapPt, swapLR, type Shaper } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const stairOf = (m: Model, id: Id): Stair =>
  m.stairs?.[id] ?? fail('not-found', `Schodiště ${id} neexistuje`);
const put = (m: Model, list: readonly Stair[]): Model => ({
  ...m,
  stairs: { ...m.stairs, ...Object.fromEntries(list.map((s) => [s.id, s])) },
});
const shift = (p: Vec2, v: Vec3): Vec2 => ({ x: p.x + v.x, y: p.y + v.y });
/** Body schodiště i jeho sloupků (díly schodiště, S5a) přenesené zobrazením f. */
const mapped = (s: Stair, f: (p: Vec2) => Vec2, flip = false): Stair => ({
  ...s,
  points: s.points.map(f),
  // Stopa a připíchnuté hrany jdou se schodištěm; zrcadlení prohodí levý a pravý okraj zón.
  footprint: mapZones(s.footprint, f, flip),
  steps: Object.fromEntries(
    Object.entries(s.steps).map(([k, o]) => [
      k,
      {
        ...o,
        riserLine: o.riserLine && ([f(o.riserLine[flip ? 1 : 0]), f(o.riserLine[flip ? 0 : 1])] as const),
        // Vlastní obrys stupně (K3) jde se schodištěm; zrcadlení obrátí pořadí bodů i kotvu.
        ...(o.outline && { outline: flip ? o.outline.map(f).reverse() : o.outline.map(f) }),
        ...(o.anchor && { anchor: [f(o.anchor[flip ? 1 : 0]), f(o.anchor[flip ? 0 : 1])] as const }),
      },
    ]),
  ),
  supports: s.supports.map((x) => ({ ...x, point: f(x.point) })),
});
const moved = (s: Stair, v: Vec3): Stair => mapped(s, (p) => shift(p, v));

/** Kopie konzolového schodiště se naváže na stěnu u svého okraje, ne na stěnu originálu (fronta 07-2). */
function rebind(m: Model, s: Stair): Stair {
  if (!s.wallId) return s;
  const g = stairGeometry(m, s);
  return { ...s, wallId: (typeof g === 'string' ? null : cantileverWall(m, s, g))?.wallId ?? null };
}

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
        const c = rebind(model, { ...moved(stairOf(model, id), v), id: ctx.newId() });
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
          return { ...mapped(s, (p) => mapPt(t, p), t.mirrored), lineAt: swapLR(t, s.lineAt) };
        }),
      ),
      ids,
      t,
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        const s = stairOf(model, id);
        const c = rebind(model, {
          ...mapped(s, (p) => mapPt(t, p), t.mirrored),
          id: ctx.newId(),
          lineAt: swapLR(t, s.lineAt),
        });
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
