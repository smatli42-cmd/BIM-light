// Tvarovače konstrukcí (otočení / zrcadlení shodností): stěny (zrcadlení obrátí stranu tloušťky a oblouk,
// otvory jdou se stěnou po její ose), desky (s otvory jen v nich), střechy (hrany se přečíslují), trámy
// (zrcadlení obrátí boční zarovnání a natočení průřezu; kopie přepojí zakončení jako posunovač).
import type { Id } from '../ids/index.ts';
import { putElements, putOpenings, putSlabOpenings } from '../model/update.ts';
import { wallOf } from '../commands/lookup.ts';
import { applyWallChanges, both } from '../commands/wall/shared.ts';
import { copyWallsComposed } from '../commands/wall/copy.ts';
import { slabOf } from '../commands/slab/shared.ts';
import { roofOf } from '../commands/roof/shared.ts';
import { beamOf, lockIfGenerated } from '../commands/beam/shared.ts';
import type { PlaceTurn } from '../beam/carry.ts';
import { dropPlace } from '../beam/follow.ts';
import { turnedRotation } from '../beam/geometry.ts';
import { withMirroredFill, withTurnedTag } from '../opening/mirror.ts';
import type { Opening } from '../opening/types.ts';
import { mirrorDormers } from '../dormer/mirror.ts';
import { mirrorOutlineDims } from '../dimension/outline-follow.ts';
import { mirrorSlabEdges } from '../railing/edge-remap.ts';
import { carryDrains, copyDrains, mappedDrainage } from '../flat-roof/carry.ts';
import { withCarriedEdges } from '../slab/carry-edges.ts';
import { relinkByContact } from '../slab/contact-edges.ts';
import { detachedSegments, followsWalls, linkedWalls } from '../slab/edge-path.ts';
import { sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Beam } from '../beam/types.ts';
import type { Slab } from '../slab/types.ts';
import { copiedRoof } from '../roof/copy.ts';
import { putMirroredRoof } from '../roof/rehost.ts';
import { mirrorFrameKeys } from '../roof-frame/mirror-keys.ts';
import type { Roof } from '../roof/types.ts';
import type { Wall } from '../wall/types.ts';
import type { WallMotion } from '../wall/propagate.ts';
import { wallChain } from '../group/placement.ts';
import { liftRoofs, liftSlabs, liftWalls, mapOpenings } from './movers-build.ts';
import { relinked, withItsRoof, withPlace, type Relink } from './movers-beam.ts';
import { withMirroredPads, withTurnedNotes } from './movers-footing.ts';
import {
  mapDir,
  mapEdges,
  mapOutline,
  mapPath,
  mapPt,
  swapLR,
  type Shaper,
  type Similarity,
} from './similar.ts';
import type { CopyMaps } from './types.ts';

/** Střešní okna střechy, která jdou jen s ní; kóty vybraných oken obrátí zrcadlení otvorů samo. */
const ownWindows = (m: Model, roofId: Id, selected: readonly Id[]): ReadonlySet<Id> =>
  new Set(
    Object.values(m.slabOpenings)
      .filter((o) => o.roofPlace && o.hostIds.includes(roofId) && !selected.includes(o.id))
      .map((o) => o.id),
  );

const shapedWall = (w: Wall, t: Similarity): Wall => ({
  ...w,
  path: mapPath(t, w.path),
  side: t.mirrored ? (w.side === 'left' ? 'right' : 'left') : w.side,
});

export const wallShaper: Shaper = {
  key: 'wallIds',
  transform(model, ids, t, _ctx, sel) {
    const moved = ids.map((id) => shapedWall(wallOf(model, id), t));
    const motion = new Map<Id, WallMotion>(ids.map((id) => [id, both('free')]));
    const own = new Set(ids);
    const fills = Object.values(model.openings).filter((o) => o.fill && own.has(o.hostId));
    const turn = (o: Opening) => withTurnedTag(t.mirrored ? withMirroredFill(o) : o, (v) => mapDir(t, v));
    const turned = fills.length ? putOpenings(model, fills.map(turn)) : model;
    const next = liftWalls(applyWallChanges(turned, moved, motion), ids, t.z);
    return withTurnedNotes(next, ids, t, sel.footingIds);
  },
  copy(model, ids, ts, ctx, maps: CopyMaps) {
    let m = model;
    const created: Id[] = [];
    ts.forEach((t, i) => {
      const r = copyWallsComposed(m, ids, wallChain(t), ctx);
      m = liftWalls(r.model, r.ids, t.z);
      const map = maps[i] as Map<Id, Id>;
      ids.forEach((id, k) => {
        const c = r.ids[k];
        if (!c) return;
        map.set(id, c);
        mapOpenings(m, id, c, map);
      });
      created.push(...r.ids);
    });
    return { model: m, created };
  },
};

/** Deska zobrazená shodností; vazby hran se v novém místě určí znovu dotykem (odpojené zůstanou). */
const shapedSlab = (m: Model, s: Slab, t: Similarity, wallOf: (id: Id) => Id | undefined): Slab => {
  const holes = s.holes?.map((h) => mapOutline(t, h));
  const detached = detachedSegments(s).map(([a, b]) => mapOutline(t, [a, b]) as [Vec2, Vec2]);
  const { link: _l, ...rest } = s;
  const next = { ...rest, outline: mapOutline(t, s.outline), ...(holes && { holes }) };
  const keep = new Set([...linkedWalls(s)].flatMap((id) => wallOf(id) ?? []));
  return withCarriedEdges(s, relinkByContact(m, next, detached, keep), wallOf, t.mirrored);
};

export const slabShaper: Shaper = {
  key: 'slabIds',
  transform(model, all, t, _ctx, sel) {
    // Deska navázaná na stěny mimo výběr (nebo na místnost) jde za stěnami (deska-sleduje-stěny 3.2 bod 7).
    const walls = new Set(sel.wallIds ?? []);
    const ids = all.filter((id) => !followsWalls(slabOf(model, id), walls));
    const set = new Set(ids);
    // Otvor, jehož všechny desky se zobrazují, jde s nimi (jako posun desky).
    const along = Object.values(model.slabOpenings)
      .filter((o) => o.hostIds.every((h) => set.has(h)))
      .map((o) => ({ ...o, outline: mapOutline(t, o.outline) }));
    // Vpusti a směr spádu jdou s deskou (plocha-strecha P1).
    const m = carryDrains(putSlabOpenings(model, along), set, (p) => mapPt(t, p));
    const shaped = putElements(
      m,
      ids.map((id) => shapedSlab(m, slabOf(m, id), t, (w) => (walls.has(w) ? w : undefined))),
    );
    // Zrcadlení obrátí pořadí bodů obrysu – zábradlí po hranách desky zůstane na svých hranách (revize 25-1).
    // Stejně tak kóty k hranám a rohům desky i jejích otvorů (revize 28-2).
    const turned = new Set([...ids, ...along.map((o) => o.id)]);
    const kept = t.mirrored ? mirrorOutlineDims(mirrorSlabEdges(shaped, set), turned) : shaped;
    return liftSlabs(kept, all, t.z);
  },
  copy(model, ids, ts, ctx, maps) {
    let m = model;
    const copies = ts.flatMap((t, i) =>
      ids.map((id) => {
        // Kopie: vazby hran podle dotyku v novém místě (obvykle žádné; se stěnami na kopiích stěn).
        const f = (p: Vec2) => mapPt(t, p);
        const s = mappedDrainage(
          shapedSlab(model, slabOf(model, id), t, (w) => maps[i]?.get(w)),
          f,
        );
        const c = { ...s, id: ctx.newId(), topOffset: s.topOffset + t.z };
        maps[i]?.set(id, c.id);
        m = copyDrains(m, id, c.id, f, ctx.newId);
        return c;
      }),
    );
    return { model: putElements(m, copies), created: copies.map((s) => s.id) };
  },
};

const shapedRoof = (r: Roof, t: Similarity): Roof => ({
  ...r,
  outline: mapOutline(t, r.outline),
  edges: mapEdges(t, r.edges),
});

/** Ručně posunuté popisky střešních oken střechy se otočí s ní (RD-115). */
const turnedWindowTags = (m: Model, roofId: Id, t: Similarity): Model =>
  putSlabOpenings(
    m,
    Object.values(m.slabOpenings)
      .filter((o) => o.fill?.tagOffset && o.hostIds[0] === roofId)
      .map((o) => withTurnedTag(o, (v) => mapDir(t, v))),
  );

export const roofShaper: Shaper = {
  key: 'roofIds',
  transform: (model, ids, t, _ctx, sel) =>
    liftRoofs(
      // Zrcadlení obrátí pořadí hran – vikýře, okna a napojení zůstanou na své rovině.
      ids.reduce((m, id) => {
        const r = shapedRoof(roofOf(m, id), t);
        m = turnedWindowTags(m, id, t);
        if (!t.mirrored) return putElements(m, [r]);
        const put = mirrorOutlineDims(putMirroredRoof(m, r), ownWindows(m, id, sel.slabOpeningIds ?? []));
        return mirrorFrameKeys(m, mirrorDormers(put, id, new Set(sel.wallIds)), id, (p) => mapPt(t, p));
      }, model),
      ids,
      t.z,
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts
      .flatMap((t, i) =>
        ids.map((id) => {
          const r = shapedRoof(roofOf(model, id), t);
          const c = { ...r, id: ctx.newId(), refOffset: r.refOffset + t.z };
          maps[i]?.set(id, c.id);
          return { c, i };
        }),
      )
      .map(({ c, i }) => copiedRoof(model, c, maps[i] as Map<Id, Id>, ts[i]?.mirrored));
    return { model: putElements(model, copies), created: copies.map((r) => r.id) };
  },
};

function shapedBeam(b: Beam, t: Similarity): Beam {
  const end = (p: Beam['start']) => ({ ...mapPt(t, p), z: p.z + t.z });
  const dir = (d: Vec2) => sub(mapPt(t, d), mapPt(t, { x: 0, y: 0 }));
  return {
    ...b,
    start: end(b.start),
    end: end(b.end),
    hAlign: swapLR(t, b.hAlign),
    rotation: turnedRotation(b, dir, t.mirrored),
  };
}

const turnOf = (t: Similarity): PlaceTurn => ({ at: (p) => mapPt(t, p), dz: t.z, mirrored: t.mirrored });

export const beamShaper: Shaper = {
  key: 'beamIds',
  transform: (model, ids, t, _ctx, sel) => {
    const next = putElements(
      model,
      ids.map((id) => {
        const was = beamOf(model, id);
        const b = withPlace(was, dropPlace(shapedBeam(was, t)), sel, turnOf(t));
        // Krov otočený nebo zrcadlený se svou střechou vede dál generátor, jako při posunu (RD-81).
        return withItsRoof(model, was, sel) ? b : lockIfGenerated(b);
      }),
    );
    return withMirroredPads(model, next, ids, t);
  },
  copy(model, ids, ts, ctx, maps) {
    const beams = ids.map((id) => beamOf(model, id));
    const copies = ts.flatMap((t, i) =>
      beams.map((b, k) => {
        const { generator: _g, ...c } = dropPlace(shapedBeam(b, t));
        const copy = { ...c, id: ctx.newId() } as Beam;
        maps[i]?.set(ids[k] as Id, copy.id);
        return copy;
      }),
    );
    const placed = putElements(model, copies);
    const copied = new Set(ids);
    const fixed = ts.flatMap((t, i) => {
      const r: Relink = { m: placed, map: maps[i] as Map<Id, Id>, copied, turn: turnOf(t) };
      return beams.map((b, k) => relinked(b, copies[i * beams.length + k] as Beam, r));
    });
    return { model: putElements(model, fixed), created: fixed.map((b) => b.id) };
  },
};
