// Navázaný přepočet skupin po každém příkazu (jako followSlabs): úklid smazaných členů, posun celé
// instance = změna umístění, změna obsahu propojené instance = přenos do všech instancí téhož typu.
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CommandFailure } from '../commands/types.ts';
import { copyGroupContent, shifted, type Vec3 } from './copy.ts';
import { deleteMembers } from './delete.ts';
import { instancesOf, leafMembers, memberKind, nestedGroups } from './members.ts';
import { relative } from './placement.ts';
import type { Group } from './types.ts';

/** Odebere neexistující členy, prázdné skupiny a nepoužité typy skupin. */
export function pruneGroups(m: Model): Model {
  if (!Object.keys(m.groups).length && !Object.keys(m.groupTypes).length) return m;
  let groups = { ...m.groups };
  let changed = false;
  for (let pass = 0; pass < 20; pass++) {
    let again = false;
    const next: Record<Id, Group> = {};
    for (const g of Object.values(groups)) {
      const memberIds = g.memberIds.filter((id) => groups[id] || memberKind(m, id) !== null);
      if (!memberIds.length) {
        again = true;
        continue;
      }
      next[g.id] = memberIds.length === g.memberIds.length ? g : { ...g, memberIds };
      if (next[g.id] !== g) again = true;
    }
    groups = next;
    if (!again) break;
    changed = true;
  }
  const used = new Set(Object.values(groups).map((g) => g.typeId));
  const types = Object.values(m.groupTypes).filter((t) => used.has(t.id));
  if (!changed && types.length === Object.keys(m.groupTypes).length) return m;
  return { ...m, groups, groupTypes: Object.fromEntries(types.map((t) => [t.id, t])) };
}

/** Body, podle kterých se pozná posun celé instance (konce stěn, obrysy desek a střech, konce trámů). */
export function anchors(m: Model, id: Id): Vec3[] {
  const el = m.elements[id];
  if (!el) return [];
  const flat = (p: { x: number; y: number }) => ({ x: p.x, y: p.y, z: 0 });
  if (el.category === 'wall') return [flat(el.path.start), flat(el.path.end)];
  if (el.category === 'beam') return [el.start, el.end];
  return el.outline.map(flat);
}

const sameSet = (a: readonly Id[], b: readonly Id[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** Společný vektor posunu všech prvků instance, nebo null (změnil se tvar, ne poloha). */
function rigidShift(before: Model, after: Model, ids: readonly Id[]): Vec3 | null {
  let v: Vec3 | null = null;
  for (const id of ids) {
    const a = anchors(before, id);
    const b = anchors(after, id);
    if (!a.length || a.length !== b.length) return null;
    for (let i = 0; i < a.length; i++) {
      const p = a[i] as Vec3;
      const q = b[i] as Vec3;
      const d = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
      if (!v) v = d;
      else if (Math.abs(d.x - v.x) > 0.01 || Math.abs(d.y - v.y) > 0.01 || Math.abs(d.z - v.z) > 0.01)
        return null;
    }
  }
  return v && Math.hypot(v.x, v.y, v.z) > 0.01 ? v : null;
}

type Change = { kind: 'none' } | { kind: 'moved'; v: Vec3 } | { kind: 'content' };

/** Prvky (konstrukce) skupiny – podle nich se pozná posun celé instance. */
const elementMembers = (m: Model, gid: Id) => leafMembers(m, gid).filter((id) => m.elements[id]);

function changeOf(before: Model, after: Model, g: Group): Change {
  const was = elementMembers(before, g.id);
  const now = elementMembers(after, g.id);
  const same = sameSet(was, now);
  const touched = now.filter((id) => after.elements[id] !== before.elements[id]);
  if (same && !touched.length) return { kind: 'none' };
  if (same && touched.length === now.length) {
    const v = rigidShift(before, after, now);
    if (v) return { kind: 'moved', v };
  }
  return { kind: 'content' };
}

function withPlacementShift(m: Model, g: Group, v: Vec3): Model {
  const groups = { ...m.groups };
  for (const id of [g.id, ...nestedGroups(m, g.id)]) {
    const x = groups[id];
    if (x) groups[id] = { ...x, placement: shifted(x.placement, v) };
  }
  return { ...m, groups };
}

/** Nový typ pro instanci, kterou nejde přenosem upravit (otočená skupina s jinými prvky než stěnami). */
function detached(m: Model, target: Group, ctx: CommandContext): Model {
  const base = (m.groupTypes[target.typeId]?.name ?? 'Skupina').replace(/-\d+$/, '');
  const used = new Set(Object.values(m.groupTypes).map((t) => t.name));
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  const type = { id: ctx.newId(), name: `${base}-${n}` };
  return {
    ...m,
    groups: { ...m.groups, [target.id]: { ...target, typeId: type.id } },
    groupTypes: { ...m.groupTypes, [type.id]: type },
  };
}

/** Přenese obsah zdrojové instance do cílové (transformace = rozdíl jejich umístění). */
function propagate(m: Model, source: Group, target: Group, ctx: CommandContext): Model {
  const nested = nestedGroups(m, target.id);
  const cleared = deleteMembers(m, leafMembers(m, target.id));
  const base = {
    ...cleared,
    groups: Object.fromEntries(Object.entries(cleared.groups).filter(([id]) => !nested.includes(id))),
  };
  try {
    const r = copyGroupContent(base, source.id, relative(source.placement, target.placement), ctx);
    return { ...r.model, groups: { ...r.model.groups, [target.id]: { ...target, memberIds: r.memberIds } } };
  } catch (e) {
    if (e instanceof CommandFailure) return detached(m, target, ctx);
    throw e;
  }
}

/** Po příkazu: úklid, posun instancí a přenos změny obsahu propojených instancí. */
export function followGroups(before: Model, input: Model, ctx: CommandContext): Model {
  let m = pruneGroups(input);
  if (!Object.keys(m.groups).length) return m;
  const sources = new Map<Id, Group>();
  for (const g of Object.values(m.groups)) {
    const was = before.groups[g.id];
    // Nová instance, nebo příkaz skupiny sám nastavil umístění (otočení, zrcadlení) – nic se nepřenáší.
    if (!was || was.placement !== g.placement) continue;
    const c = changeOf(before, m, g);
    if (c.kind === 'moved') m = withPlacementShift(m, g, c.v);
    else if (c.kind === 'content' && !sources.has(g.typeId)) sources.set(g.typeId, g);
  }
  for (const [typeId, source] of sources) {
    for (const target of instancesOf(m, typeId)) {
      if (target.id === source.id) continue;
      const src = m.groups[source.id];
      if (src) m = propagate(m, src, target, ctx);
    }
  }
  return m;
}
