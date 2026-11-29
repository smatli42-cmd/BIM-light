// Navázaný přepočet skupin po každém příkazu (jako followSlabs): úklid smazaných členů, posun celé
// instance = změna umístění, změna obsahu propojené instance = přenos do všech instancí téhož typu.
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { deleteElements } from '../rules/delete.ts';
import { copyableMembers, copyGroupContent, shifted, type Vec3 } from './copy.ts';
import { instancesOf, memberKind, nestedGroups } from './members.ts';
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

function changeOf(before: Model, after: Model, g: Group): Change {
  const was = copyableMembers(before, g.id);
  const now = copyableMembers(after, g.id);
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

/** Přenese obsah zdrojové instance do cílové (stejné umístění vůči originálu jako dosud). */
function propagate(m: Model, source: Group, target: Group, ctx: CommandContext): Model {
  const v = {
    x: target.placement.x - source.placement.x,
    y: target.placement.y - source.placement.y,
    z: target.placement.z - source.placement.z,
  };
  const nested = nestedGroups(m, target.id);
  const keep = target.memberIds.filter((id) => !m.groups[id] && !m.elements[id]);
  const cleared = deleteElements(m, copyableMembers(m, target.id));
  const base = {
    ...cleared,
    groups: Object.fromEntries(Object.entries(cleared.groups).filter(([id]) => !nested.includes(id))),
  };
  const r = copyGroupContent(base, source.id, v, ctx);
  const memberIds = [...r.memberIds, ...keep];
  return { ...r.model, groups: { ...r.model.groups, [target.id]: { ...target, memberIds } } };
}

/** Po příkazu: úklid, posun instancí a přenos změny obsahu propojených instancí. */
export function followGroups(before: Model, input: Model, ctx: CommandContext): Model {
  let m = pruneGroups(input);
  if (!Object.keys(m.groups).length) return m;
  const sources = new Map<Id, Group>();
  for (const g of Object.values(m.groups)) {
    if (!before.groups[g.id]) continue;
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
