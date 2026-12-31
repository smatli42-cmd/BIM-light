// Kaslík na trám ve službě přesunu, kopie, otočení a zrcadlení. Kaslík z trámů jde za nimi sám; kopie bez nich
// a kaslík s vlastní osou mají polohu vlastní.
import { detachedBox } from '../beam-box/follow.ts';
import { atBox } from '../beam-box/hull.ts';
import { solvedBox } from '../beam-box/solve.ts';
import type { BeamBox } from '../beam-box/types.ts';
import { fail } from '../commands/types.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapPt, type Shaper, type Similarity } from './similar.ts';
import { flat, type CopyMaps, type Mover, type SelectionIds, type Vec3 } from './types.ts';

const boxOf = (m: Model, id: Id): BeamBox => m.beamBoxes[id] ?? fail('not-found', `Kaslík ${id} neexistuje`);

const put = (m: Model, list: readonly BeamBox[]): Model => ({
  ...m,
  beamBoxes: { ...m.beamBoxes, ...Object.fromEntries(list.map((b) => [b.id, b])) },
});

type PointMap = (p: Vec2) => Vec2;

const mapped = (b: BeamBox, map: PointMap): BeamBox =>
  b.host.kind === 'axis' ? { ...b, host: { ...b.host, start: map(b.host.start), end: map(b.host.end) } } : b;

const raised = (b: BeamBox, z: number): BeamBox =>
  z && b.bottom !== undefined ? { ...b, bottom: b.bottom + z } : b;

/** Zrcadlením se vymění levá a pravá strana. */
const swapped = (b: BeamBox): BeamBox => ({
  ...b,
  gaps: { ...b.gaps, left: b.gaps.right, right: b.gaps.left },
  faces: { left: b.faces.right, right: b.faces.left },
  ...(b.upTo && {
    upTo: { ...(b.upTo.right && { left: 'slope' }), ...(b.upTo.left && { right: 'slope' }) },
  }),
});

/** Kaslíky trámů zrcadlených na místě: strany zůstanou na svých bocích trámu. */
export function mirroredBoxes(m: Model, t: Similarity, beamIds: readonly Id[]): Model {
  if (!t.mirrored || !beamIds.length) return m;
  const list = Object.values(m.beamBoxes).filter(
    (b) => b.host.kind === 'beams' && b.host.beamIds.every((id) => beamIds.includes(id)),
  );
  return list.length ? put(m, list.map(swapped)) : m;
}

function copies(
  m: Model,
  ids: readonly Id[],
  maps: CopyMaps,
  newId: () => Id,
  change: (b: BeamBox, i: number) => BeamBox,
) {
  const out: BeamBox[] = [];
  maps.forEach((ours, i) =>
    ids.forEach((id) => {
      const b = boxOf(m, id);
      const beams = b.host.kind === 'beams' ? b.host.beamIds.map((x) => ours.get(x)) : [];
      const solved = solvedBox(m, id);
      const hosted = beams.length > 0 && beams.every((x) => x !== undefined);
      const base = hosted || b.host.kind === 'axis' ? b : solved ? detachedBox(m, solved) : null;
      if (!base) return;
      const own = change(base, i);
      const copy = {
        ...own,
        id: newId(),
        ...(hosted && { host: { kind: 'beams', beamIds: beams as Id[] } as const }),
      };
      ours.set(id, copy.id);
      out.push(copy);
    }),
  );
  return { model: put(m, out), created: out.map((b) => b.id) };
}

/** Kaslík sám se od trámu neposune; ve výběru s ním jde za ním. */
function checkAlone(m: Model, ids: readonly Id[], sel: SelectionIds) {
  const only = Object.values(sel).reduce((n, x) => n + (x?.length ?? 0), 0) === ids.length;
  if (only && ids.every((id) => boxOf(m, id).host.kind === 'beams'))
    fail('invalid', 'Kaslík drží trám a posune se s ním. Odstup od trámu změňte v panelu: Odsazení.');
}

export const beamBoxMover: Mover = {
  key: 'beamBoxIds',
  label: 'kaslíky na trám',
  move(m, ids, v, _ctx, sel) {
    checkAlone(m, ids, sel);
    return put(
      m,
      ids.map((id) =>
        raised(
          mapped(boxOf(m, id), (p) => add(p, flat(v))),
          v.z,
        ),
      ),
    );
  },
  copy: (m, ids, vs, ctx, maps) =>
    copies(m, ids, maps, ctx.newId, (b, i) => {
      const v = vs[i] as Vec3;
      return raised(
        mapped(b, (p) => add(p, flat(v))),
        v.z,
      );
    }),
  grips(m, id) {
    const b = solvedBox(m, id);
    if (!b) return [];
    const z = b.bottom - (m.storeys[b.box.storeyId]?.elevation ?? 0);
    const [first, last] = [b.spans[0], b.spans.at(-1)];
    if (!first || !last) return [];
    return [
      atBox(b.hull.frame, first.s0, first.left.x),
      atBox(b.hull.frame, first.s0, first.right.x),
      atBox(b.hull.frame, last.s1, last.left.x),
      atBox(b.hull.frame, last.s1, last.right.x),
    ].map((p) => ({ ...p, z }));
  },
};

export const beamBoxShaper: Shaper = {
  key: 'beamBoxIds',
  transform: (m, ids, t) =>
    put(
      m,
      ids.map((id) => {
        const b = mapped(boxOf(m, id), (p) => mapPt(t, p));
        return t.mirrored && b.host.kind === 'axis' ? swapped(b) : b;
      }),
    ),
  copy: (m, ids, ts, ctx, maps) =>
    copies(m, ids, maps, ctx.newId, (b, i) => {
      const t = ts[i] as Similarity;
      const own = mapped(b, (p) => mapPt(t, p));
      return t.mirrored ? swapped(own) : own;
    }),
};
