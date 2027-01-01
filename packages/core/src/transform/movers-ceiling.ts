// Podhled ve službě přesunu, kopie, otočení a zrcadlení. Podhled přes celou místnost drží její obrys: vodorovně se
// sám neposune, jde za místností (kopie dostane kopii místnosti, bez ní vlastní obrys); svisle se mění výška.
import { checkHeight } from '../ceiling/check-height.ts';
import { mapRing } from '../ceiling/ring.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { ownOutline, unfitted } from '../ceiling/follow.ts';
import type { Ceiling, CeilingHeight, CeilingOutline } from '../ceiling/types.ts';
import { fail } from '../commands/types.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapPt, type Shaper, type Similarity } from './similar.ts';
import { flat, type CopyMaps, type Mover, type SelectionIds, type Vec3 } from './types.ts';

const ceilingOf = (m: Model, id: Id): Ceiling =>
  m.ceilings[id] ?? fail('not-found', `Podhled ${id} neexistuje`);

const put = (m: Model, list: readonly Ceiling[]): Model => ({
  ...m,
  ceilings: { ...m.ceilings, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});

const heights = (c: Ceiling): CeilingHeight[] => [c.height, ...(c.levels ?? []).map((l) => l.height)];

/** Posun výšky všech úrovní: od podlahy nahoru, pod stropem opačně. `slab` = strop jde s podhledem. */
function lifted(c: Ceiling, z: number, slab: boolean): Ceiling {
  const up = (h: CeilingHeight): CeilingHeight => {
    if (h.from === 'floor') return { ...h, value: h.value + z };
    return slab ? h : { ...h, value: h.value - z };
  };
  const levels = c.levels?.map((l) => ({ ...l, height: up(l.height) }));
  return { ...c, height: up(c.height), ...(levels && { levels }) };
}

/** Svislý posun do mezí místnosti; výška pod stropem jde s deskou, která se posouvá také. */
function raised(m: Model, ids: readonly Id[], z: number, sel: SelectionIds): Model {
  if (!z) return m;
  const slab = !!sel.slabIds?.length;
  // Čelo podhledu vikýře sahá k šikmině; bez střechy se s podhledem nezvedne.
  const list = ids.map((id) =>
    lifted(sel.roofIds?.length ? ceilingOf(m, id) : unfitted(ceilingOf(m, id)), z, slab),
  );
  const out = put(m, list);
  if (!slab) list.forEach((c) => heights(c).forEach((h) => checkHeight(out, c, h)));
  return out;
}

/** Zobrazení bodu (posun, otočení, zrcadlení); obrysy zůstanou proti směru hodin a oblouky oblouky. */
type PointMap = (p: Vec2) => Vec2;

const shift =
  (v: Vec3): PointMap =>
  (p) =>
    add(p, flat(v));
const shape =
  (t: Similarity): PointMap =>
  (p) =>
    mapPt(t, p);

const mappedOutline = (o: Extract<CeilingOutline, { kind: 'own' }>, map: PointMap): CeilingOutline => ({
  ...mapRing(o, map),
  ...(o.rises && { rises: o.rises.map((r) => ({ ...r, at: map(r.at) })) }),
  ...(o.holes && { holes: o.holes.map((points) => mapRing({ points }, map).points) }),
});

/** Úrovně a výjimky hran podhledu po zobrazení. */
const withLevels = (c: Ceiling, map: PointMap): Ceiling => ({
  ...c,
  ...(c.levels && {
    levels: c.levels.map((l) => (l.shape.kind === 'own' ? { ...l, shape: mapRing(l.shape, map) } : l)),
  }),
  ...(c.edges && { edges: c.edges.map((u) => (u.at ? { ...u, at: map(u.at) } : u)) }),
});

/** Podhled s vlastním obrysem i úrovněmi; vázaný na místnost drží její obrys a jde až za ní. */
const mapped = (c: Ceiling, map: PointMap): Ceiling =>
  c.outline.kind === 'own' ? { ...withLevels(c, map), outline: mappedOutline(c.outline, map) } : c;

/** Kopie podhledů vázaných na místnost se vrací s ní z odkladiště: jejich úrovně a výjimky hran jdou o `v`. */
export function levelsWithRoom(m: Model, ids: readonly Id[], v: Vec3): Model {
  const bound = ids.flatMap((id) => {
    const c = m.ceilings[id];
    return c?.outline.kind === 'room' ? [withLevels(c, shift(v))] : [];
  });
  return bound.length ? put(m, bound) : m;
}

/** Ukončení u stěn kopie: stěny, které se zkopírovaly také, a volba pro všechny stěny. */
function copiedWalls(c: Ceiling, ours: ReadonlyMap<Id, Id>): Ceiling {
  const { wallEdges, ...rest } = c;
  const kept = (wallEdges ?? []).flatMap((u) => {
    const wallId = u.wallId && ours.get(u.wallId);
    return u.wallId && !wallId ? [] : [{ ...u, wallId: wallId ?? null }];
  });
  return kept.length ? { ...rest, wallEdges: kept } : rest;
}

/** Kopie: v kopii místnosti drží její obrys, jinak vlastní obrys na místě kopie. */
function copies(m: Model, ids: readonly Id[], maps: CopyMaps, newId: () => Id, map: (i: number) => PointMap) {
  const out: Ceiling[] = [];
  maps.forEach((ours, i) =>
    ids.forEach((id) => {
      const c = ceilingOf(m, id);
      const o = c.outline;
      const roomId = o.kind === 'room' ? ours.get(o.roomId) : undefined;
      const own = o.kind === 'own' ? o : ownOutline(m, o.roomId);
      if (!roomId && !own) return;
      const outline: CeilingOutline = roomId ? { kind: 'room', roomId } : mappedOutline(own as never, map(i));
      // Podhled vikýře patří kopii vikýře; bez ní je samostatný.
      const { generator: g, ...free } = copiedWalls(withLevels(c, map(i)), ours);
      const owner = g && ours.get(g.generatorId);
      const link = g && owner ? { generator: { ...g, generatorId: owner } } : {};
      const copy = { ...free, ...link, id: newId(), outline };
      ours.set(id, copy.id);
      out.push(copy);
    }),
  );
  return { model: put(m, out), created: out.map((c) => c.id) };
}

/** Stěny kolem místnosti podhledu; vlastní obrys žádné nemá. */
function wallsAround(m: Model, c: Ceiling): Id[] {
  const room = c.outline.kind === 'room' ? m.rooms[c.outline.roomId] : undefined;
  return room ? roomSurfaces(m, room).flatMap((s) => (s.place === 'wall' && s.wallId ? [s.wallId] : [])) : [];
}

/**
 * Otočení nebo zrcadlení všech stěn místnosti vezme s sebou i tvary úrovní jejího podhledu, ať je vybraný, nebo ne.
 * Z nového obrysu se otočení poznat nedá (obdélník sedí víckrát), proto se bere přímo použitá shodnost.
 */
export function turnLevels(before: Model, m: Model, t: Similarity, sel: SelectionIds): Model {
  const picked = new Set(sel.wallIds);
  if (!picked.size) return m;
  const turned = Object.values(m.ceilings).filter((c) => {
    const walls = c.levels?.length || c.edges ? wallsAround(before, c) : [];
    return walls.length > 0 && walls.every((id) => picked.has(id));
  });
  return turned.length
    ? put(
        m,
        turned.map((c) => withLevels(c, shape(t))),
      )
    : m;
}

/**
 * Vodorovný posun podhledů, které drží obrys místnosti, bez jejích stěn: sám podhled nejde nikam (odmítne se
 * s vysvětlením), ve výběru s jinými prvky zůstane na místě a ohlásí se.
 */
export function heldCeilings(m: Model, sel: SelectionIds, v: Vec3): string | null {
  if (Math.hypot(v.x, v.y) < 1e-6) return null;
  const held = (sel.ceilingIds ?? []).filter((id) => {
    const c = m.ceilings[id];
    return c?.outline.kind === 'room' && !wallsAround(m, c).some((w) => sel.wallIds?.includes(w));
  });
  if (!held.length) return null;
  const why =
    'drží obrys místnosti a posune se jen s jejími stěnami. Vazbu vypnete v panelu: Drží se obrysu.';
  const only = Object.values(sel).reduce((n, x) => n + (x?.length ?? 0), 0) === held.length;
  if (only && !v.z) fail('invalid', `Podhled ${why}`);
  return `Podhled zůstal na místě: ${why}`;
}

export const ceilingMover: Mover = {
  key: 'ceilingIds',
  label: 'podhledy',
  move: (m, ids, v, _ctx, sel) =>
    raised(
      put(
        m,
        ids.map((id) => mapped(ceilingOf(m, id), shift(v))),
      ),
      ids,
      v.z,
      sel,
    ),
  copy(m, ids, vs, ctx, maps, sel) {
    const r = copies(m, ids, maps, ctx.newId, (i) => shift(vs[i] as Vec3));
    const n = r.created.length / (vs.length || 1);
    const model = vs.reduce(
      (out, v, i) => raised(out, r.created.slice(i * n, (i + 1) * n), v.z, sel),
      r.model,
    );
    return { ...r, model };
  },
  grips(m, id) {
    const s = solvedCeiling(m, id);
    if (!s) return [];
    const z = s.bottom - (m.storeys[s.ceiling.storeyId]?.elevation ?? 0);
    return s.plan.flatMap((p) => p.outer.map((q) => ({ ...q, z })));
  },
};

export const ceilingShaper: Shaper = {
  key: 'ceilingIds',
  // Podhled vázaný na místnost: obrys jde za stěnami sám, tvary úrovní otočí `turnLevels`.
  transform: (m, ids, t) =>
    put(
      m,
      ids.map((id) => mapped(ceilingOf(m, id), shape(t))),
    ),
  copy: (m, ids, ts, ctx, maps) => copies(m, ids, maps, ctx.newId, (i) => shape(ts[i] as Similarity)),
};
