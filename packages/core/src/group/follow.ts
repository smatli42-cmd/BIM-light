// Navázaný přepočet skupin po každém příkazu (jako followSlabs): úklid smazaných členů, posun celé
// instance = změna umístění, změna obsahu propojené instance = přenos do všech instancí téhož typu.
import type { CommandContext } from '../commands/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { restorePieceDims } from '../piece-drawing/relink.ts';
import { CommandFailure } from '../commands/types.ts';
import { followRailings } from '../railing/follow.ts';
import { refreshStairHoles } from '../stair/follow.ts';
import { copyGroupContent, shifted, type Vec3 } from './copy.ts';
import { deleteMembers } from './delete.ts';
import { keepHosted, withOpenings } from './keep-hosted.ts';
import { keepTops, splitPairs } from './keep-tops.ts';
import { keepItemMarks } from './keep-marks.ts';
import { anchors, contentIds, recordOf, touchedByCommand } from './content.ts';
import { copyContentToStorey } from './storeys.ts';
import { keepRoomNumbers } from '../room/copied-number.ts';
import { lostAnnotations, lostAnnotationsNote, lostRailings, LOST_RAILINGS_NOTE } from './follow-notes.ts';
import { withMemberMarks } from '../furniture-assembly/follow.ts';
import { followSharedParts } from '../furniture-assembly/shared-follow.ts';
import { followCabinetAnnotations } from '../cabinet/follow-annotations.ts';
import { relinkPieces } from '../furniture/label.ts';
import { followTerrainLevels } from '../level-dim/terrain-section.ts';
import { relinkMounts } from '../item/mount-follow.ts';
import {
  groupAssemblies,
  instancesOf,
  isMemberId,
  leafMembers,
  memberKind,
  nestedGroups,
  topGroupOf,
} from './members.ts';
import { railingHosts } from './stairs.ts';
import { relative } from './placement.ts';
import { sameContent } from './same-content.ts';
import type { Group } from './types.ts';

/** Zábradlí, jehož schodiště nebo deska už ve skupině není, v ní nezůstane (v kopii by nemělo na čem stát). */
const lostHost = (m: Model, id: Id): boolean =>
  !!m.railings[id] && railingHosts(m, id).some((h) => topGroupOf(m, h) !== topGroupOf(m, id));

/** Odebere neexistující členy, prázdné skupiny a nepoužité typy skupin. */
export function pruneGroups(m: Model): Model {
  if (!Object.keys(m.groups).length && !Object.keys(m.groupTypes).length) return m;
  let groups = { ...m.groups };
  let changed = false;
  for (let pass = 0; pass < 20; pass++) {
    let again = false;
    const next: Record<Id, Group> = {};
    for (const g of Object.values(groups)) {
      // Vnořená skupina, která v tomto úklidu zanikla, už členem není (v `m` ještě stojí – RD-109).
      const memberIds = g.memberIds.filter((id) =>
        m.groups[id] ? !!groups[id] : isMemberId(m, id) && !lostHost(m, id),
      );
      if (!memberIds.length) {
        again = true;
        continue;
      }
      next[g.id] = memberIds.length === g.memberIds.length ? g : { ...g, memberIds };
      const ex = g.excluded?.filter((id) => memberKind(m, id) !== null);
      if (ex && ex.length !== g.excluded?.length) next[g.id] = { ...(next[g.id] as Group), excluded: ex };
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

export { anchors } from './content.ts';

function sameSet(a: readonly Id[], b: readonly Id[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((id) => set.has(id));
}

/** Společný vektor posunu všech prvků instance, nebo null (změnil se tvar, ne poloha). */
function rigidShift(before: Model, after: Model, ids: readonly Id[]): Vec3 | null {
  let v: Vec3 | null = null;
  for (const id of ids) {
    const a = anchors(before, id);
    const b = anchors(after, id);
    if (a.length !== b.length) return null;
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

/**
 * Změna instance: žádná, posun celé instance (všechny prvky s kotevními body o stejný vektor, ostatní – otvory,
 * kóty – beze změny), nebo změna obsahu (i otvor ve stěně skupiny, nový otvor, místnost, kóta).
 */
export function changeOf(before: Model, after: Model, g: Group): Change {
  const was = contentIds(before, g.id);
  const now = contentIds(after, g.id);
  const same = sameSet(was, now);
  const touched = now.filter((id) => !sameContent(before, after, recordOf(before, id), recordOf(after, id)));
  if (same && !touched.length) return { kind: 'none' };
  const anchored = now.filter((id) => anchors(after, id).length);
  const allAnchoredMoved = anchored.every((id) => touched.includes(id));
  if (same && allAnchoredMoved && touched.every((id) => anchored.includes(id))) {
    const v = rigidShift(before, after, anchored);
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

const omit = <T>(rec: Readonly<Record<Id, T>>, ids: readonly Id[]): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).filter(([id]) => !ids.includes(id)));

/** Sestava `from` dostane id `to` (záznam, společné díly, členství ve skupinách). */
function renameAssembly(m: Model, from: Id, to: Id, mark: string): Model {
  const a = m.furnitureAssemblies[from];
  if (!a || from === to)
    return a && mark
      ? { ...m, furnitureAssemblies: { ...m.furnitureAssemblies, [from]: { ...a, mark } } }
      : m;
  const cabinets = { ...m.cabinets };
  for (const c of Object.values(m.cabinets))
    if (c.shared?.assemblyId === from) cabinets[c.id] = { ...c, shared: { ...c.shared, assemblyId: to } };
  const groups = { ...m.groups };
  for (const g of Object.values(m.groups))
    if (g.memberIds.includes(from))
      groups[g.id] = { ...g, memberIds: g.memberIds.map((x) => (x === from ? to : x)) };
  const furnitureAssemblies = {
    ...omit(m.furnitureAssemblies, [from]),
    [to]: { ...a, id: to, ...(mark && { mark }) },
  };
  return { ...m, cabinets, groups, furnitureAssemblies };
}

/** Sestavy cílové instance dostanou zpět svá id a značky (Rozhodl Code S2 bod 4), kusy se přečíslují. */
function keepAssemblies(m: Model, groupId: Id, old: readonly { id: Id; mark: string }[]): Model {
  const ids = groupAssemblies(m, groupId);
  if (!ids.length) return m;
  const out = ids.reduce((acc, id, i) => (old[i] ? renameAssembly(acc, id, old[i].id, old[i].mark) : acc), m);
  return followSharedParts(withMemberMarks(out));
}

/**
 * Panel nebo díl na kusu skupiny, který sám členem není, jde s kusem při kopii (furniture-part.ts); do propojené
 * instance se nepřenáší – má svoje a ty přejdou na nový kus (relinkMounts).
 */
function withoutStray(base: Model, m: Model, groupId: Id): Model {
  const own = new Set(leafMembers(m, groupId));
  const stray = Object.keys(m.items ?? {}).filter((id) => !base.items?.[id] && !own.has(id));
  return stray.length ? { ...m, items: omit(m.items, stray) } : m;
}

/** Přenese obsah zdrojové instance do cílové (transformace = rozdíl jejich umístění). */
export function propagate(m: Model, source: Group, target: Group, ctx: CommandContext): Model {
  const nested = nestedGroups(m, target.id);
  const assemblies = groupAssemblies(m, target.id);
  const old = assemblies.map((id) => ({ id, mark: m.furnitureAssemblies[id]?.mark ?? '' }));
  const cleared = deleteMembers(m, leafMembers(m, target.id));
  const base = {
    ...cleared,
    groups: omit(cleared.groups, nested),
    furnitureAssemblies: omit(cleared.furnitureAssemblies, assemblies),
  };
  // Vyloučené prvky cíle podle pořadí členů (obsah instancí je ve stejném pořadí jako typ).
  const order = leafMembers(m, target.id);
  const slots = (target.excluded ?? []).map((id) => order.indexOf(id)).filter((i) => i >= 0);
  try {
    const rel = relative(source.placement, target.placement);
    // Instance na jiném podlaží (kopie na podlaží, skupiny-rozbor 16): obsah se přenese na její podlaží.
    const r =
      target.storeyId === source.storeyId
        ? copyGroupContent(base, source.id, rel, ctx)
        : copyContentToStorey(base, source.id, rel, target.storeyId, ctx);
    const placed = keepAssemblies(
      withoutStray(
        base,
        { ...r.model, groups: { ...r.model.groups, [target.id]: { ...target, memberIds: r.memberIds } } },
        target.id,
      ),
      target.id,
      old,
    );
    if (!slots.length) return placed;
    const leaves = leafMembers(placed, target.id);
    const excluded = slots.flatMap((i) => (leaves[i] ? [leaves[i]] : []));
    return {
      ...placed,
      // Členy brát z `placed`: sestavy v něm dostaly zpět svá id (fronta S2-3).
      groups: { ...placed.groups, [target.id]: { ...(placed.groups[target.id] as Group), excluded } },
    };
  } catch (e) {
    if (e instanceof CommandFailure) return detached(m, target, ctx);
    throw e;
  }
}

/**
 * Popisky nábytku a předměty uložené na kusech cílové instance patří po přenosu novým kusům na stejném místě obsahu: `was` = členové
 * zdroje před příkazem, `order` = členové cíle před přenosem (stejné pořadí jako typ). Volné předměty si z modelu
 * před přenosem `prev` nechají i číslo. Co na prvcích cíle viselo zvenku, přejde na nástupce (keep-hosted.ts).
 */
export function keepLabels(
  m: Model,
  was: readonly Id[],
  order: readonly Id[],
  source: Id,
  target: Id,
  newId: IdGenerator,
  prev: Model = m,
  before: Model = prev,
): Model {
  if (was.length !== order.length) return m;
  const now = leafMembers(m, source);
  const fresh = leafMembers(m, target);
  // Přenos selhal (instance dostala vlastní typ): členové zůstali, popisky na nich také.
  if (order.some((id) => fresh.includes(id))) return m;
  const pairs = order.flatMap((id, i) => {
    const to = fresh[now.indexOf(was[i] as Id)];
    return to ? [[was[i] as Id, id, to] as const] : [];
  });
  const map = new Map<Id, Id>(pairs.map(([, id, to]) => [id, to]));
  const held = keepHosted(
    prev,
    keepTops(before, prev, m, [...pairs, ...splitPairs(before, prev, now, fresh, pairs)]),
    target,
    withOpenings(before, prev, m, pairs),
    newId,
  );
  const linked = relinkMounts(relinkPieces(keepItemMarks(held, prev, map, fresh), map), map);
  // Výkresy kusů instance přejdou na nové kusy i s kótami; kóta k dílci, který už není, zanikne.
  return followCabinetAnnotations(prev, restorePieceDims(prev, keepRoomNumbers(linked, prev, map), map));
}

/**
 * Po příkazu: úklid, posun instancí a přenos změny obsahu propojených instancí. Zdroj přenosu je instance, kterou
 * změnil sám příkaz (`raw` = model hned po něm), až pak ta, kterou změnil jen navázaný přepočet (08-4).
 */
export function followGroups(
  before: Model,
  input: Model,
  ctx: CommandContext,
  notes?: string[],
  raw: Model = input,
): Model {
  let m = pruneGroups(input);
  if (!Object.keys(m.groups).length) return m;
  const sources = new Map<Id, Group>();
  for (const g of Object.values(m.groups)) {
    const was = before.groups[g.id];
    // Nová instance, nebo příkaz skupiny sám nastavil umístění (otočení, zrcadlení) – nic se nepřenáší.
    // Záměna typu: obsah právě přišel z nového typu, ostatním instancím není co předat (RD-63).
    if (!was || was.placement !== g.placement || was.typeId !== g.typeId) continue;
    const c = changeOf(before, m, g);
    if (c.kind === 'moved') m = withPlacementShift(m, g, c.v);
    else if (c.kind === 'content') {
      const first = sources.get(g.typeId);
      const byCommand = (x: Group) => !!raw.groups[x.id] && touchedByCommand(before, raw, x.id);
      if (!first || (!byCommand(first) && byCommand(g))) sources.set(g.typeId, g);
    }
  }
  if (!sources.size) return m;
  const base = m;
  const replaced = new Set<Id>();
  for (const [typeId, source] of sources) {
    for (const target of instancesOf(m, typeId)) {
      if (target.id === source.id) continue;
      const src = m.groups[source.id];
      if (!src) continue;
      const order = leafMembers(m, target.id);
      for (const id of order) replaced.add(id);
      const was = leafMembers(before, src.id);
      m = keepLabels(propagate(m, src, target, ctx), was, order, src.id, target.id, ctx.newId, m, before);
    }
  }
  // Kóty a značky, které na nahrazených prvcích visely a nebyly členy skupiny, zanikly – nikdy potichu (08-2).
  // Výšková kóta v řezu na kótě terénu skupiny zaniká stejně jako kóta na otvoru (RD-99).
  m = followTerrainLevels(base, m);
  const lost = lostAnnotations(base, m, replaced);
  if (lost) notes?.push(lostAnnotationsNote(lost));
  // Přenos běží až po přepočtu schodišť: nová schodiště v cílových instancích si otvory ve stropě vyříznou
  // tady a zábradlí bez hostitele zmizí (revize 08-1).
  const out = followRailings(base, refreshStairHoles(m, ctx.newId), notes);
  // Zábradlí, jehož hostitel přenosem zanikl (nová id), zmizí – nikdy potichu (fronta R1204-6).
  if (lostRailings(base, out)) notes?.push(LOST_RAILINGS_NOTE);
  return out;
}
