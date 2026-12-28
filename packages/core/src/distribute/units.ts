// Celky pro rozmístění: celá vybraná skupina, sestava nábytku a prvek se svým hostitelem (otvor ve vybrané stěně, předmět na
// vybrané skříni) se posouvají spolu – jako jeden kus.
import { fail } from '../commands/types.ts';
import { allAssemblies, assemblyPickIds } from '../furniture-assembly/members.ts';
import type { Vec2 } from '../geometry/index.ts';
import { leafMembers } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import { itemHostId } from '../item/host-id.ts';
import type { Model } from '../model/types.ts';
import { SELECTION_KEYS, type SelectionIds, type SelectionKey } from '../transform/types.ts';
import { selectionByKind } from '../rules/items.ts';
import { planOutline } from './outline.ts';

export interface Unit {
  /** Id prvků celku; první určuje směr řady. */
  readonly ids: readonly Id[];
  readonly sel: SelectionIds;
  readonly points: readonly Vec2[];
}

/** Hostitelé prvku. Spojí se jen s vybraným hostitelem: okna ve stojící stěně jsou samostatné kusy. */
function hostsOf(m: Model, id: Id): Id[] {
  const it = m.items?.[id];
  const host = m.electroElements?.[id]?.host;
  const drain = m.drains?.[id];
  return [
    m.openings[id]?.hostId,
    ...(m.slabOpenings[id]?.hostIds ?? []),
    ...(m.worktops?.[id]?.cabinetIds ?? []),
    it && itemHostId(it),
    host?.kind === 'wall' ? host.wallId : null,
    drain?.hostId,
  ].filter((x): x is Id => !!x);
}

/** Celé vybrané skupiny a sestavy; při úpravě uvnitř skupiny jsou její prvky samostatné kusy. */
function wholes(m: Model, picked: ReadonlySet<Id>): Id[][] {
  const movable = (ids: readonly Id[]) => {
    const kinds = selectionByKind(m, ids);
    return SELECTION_KEYS.flatMap((key) => (kinds[key] ?? []).filter((id) => planOutline(m, key, id)));
  };
  return [
    ...Object.values(m.groups).map((g) => leafMembers(m, g.id).filter((id) => !g.excluded?.includes(id))),
    ...allAssemblies(m).map((a) => assemblyPickIds(m, a)),
  ]
    .filter((ids) => ids.some((id) => picked.has(id)))
    .map(movable)
    .filter((ids) => ids.length > 0 && ids.every((id) => picked.has(id)));
}

/** Neexistující id (překlep v příkazu) by rozmístilo jinou řadu – odmítne se. */
function checkIds(m: Model, sel: SelectionIds) {
  for (const key of SELECTION_KEYS)
    for (const id of sel[key] ?? [])
      if (!selectionByKind(m, [id])[key]?.includes(id)) fail('not-found', `Prvek ${id} v ${key} neexistuje`);
}

export function distributeUnits(m: Model, sel: SelectionIds): Unit[] {
  checkIds(m, sel);
  const list = SELECTION_KEYS.flatMap((key) =>
    [...new Set(sel[key] ?? [])].flatMap((id) => {
      const points = planOutline(m, key, id);
      return points ? [{ key, id, points }] : [];
    }),
  );
  const picked = new Set(list.map((x) => x.id));
  const parent = new Map<Id, Id>();
  const root = (id: Id): Id => {
    const up = parent.get(id);
    return up === undefined || up === id ? id : root(up);
  };
  const join = (a: Id, b: Id) => root(a) !== root(b) && parent.set(root(a), root(b));
  for (const { id } of list) for (const to of hostsOf(m, id)) if (picked.has(to)) join(id, to);
  for (const [first = '', ...rest] of wholes(m, picked)) rest.forEach((id) => join(id, first));
  const units = new Map<Id, { ids: Id[]; sel: Partial<Record<SelectionKey, Id[]>>; points: Vec2[] }>();
  for (const { key, id, points } of list) {
    const r = root(id);
    const u = units.get(r) ?? { ids: [], sel: {}, points: [] };
    units.set(r, u);
    u.ids.push(id);
    (u.sel[key] ??= []).push(id);
    u.points.push(...points);
  }
  return [...units.values()];
}
