// Kopie instance skupiny na jiná podlaží (skupiny-rozbor 16, Revit Vložit zarovnaně na vybraná podlaží):
// prvky se zkopírují na stejné místo v půdorysu, patří cílovému podlaží a výšky zůstanou vůči podlaží stejné
// (odsazení od podlaží; vršek „N podlaží nad“ zůstane). Vršek navázaný na desku mimo skupinu se převede na
// pevnou výšku. Kopie se dělá daleko mimo výkres a pak vrátí na místo, aby se nenapojila na originál.
import type { CommandContext } from '../commands/types.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight, type HeightBinding } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { moveSelection } from '../transform/registry.ts';
import { copyGroupContent, selectionOf, translation } from './copy.ts';
import { compose, placed, type Similarity } from './placement.ts';
import { leafMembers } from './members.ts';
import { railingsOnStairs } from './stairs.ts';
import type { Group } from './types.ts';

const FAR = { x: 1e7, y: 0, z: 0 };
const BACK = { x: -FAR.x, y: 0, z: 0 };

type Rec<T> = Readonly<Record<Id, T>>;
const retag = <T extends { storeyId: Id }>(rec: Rec<T>, ids: ReadonlySet<Id>, storeyId: Id): Record<Id, T> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, ids.has(id) ? { ...x, storeyId } : x]));

/** Vazba výšky na cílovém podlaží: vršek k desce mimo kopie se převede na pevnou výšku. */
function heightOn(m: Model, h: HeightBinding, map: ReadonlyMap<Id, Id>, storeyId: Id): HeightBinding {
  if (h.top.kind !== 'slab') return { ...h, baseStoreyId: storeyId };
  const slab = map.get(h.top.slabId);
  const r = resolveHeight(m, h);
  const top = slab ? { ...h.top, slabId: slab } : { kind: 'height' as const, value: r.top - r.bottom };
  return { ...h, baseStoreyId: storeyId, top };
}

/** Schodiště z kopií a zábradlí, která jsou jen na nich, patří cílovému podlaží (revize 08-1). */
function retargetStairs(m: Model, ids: ReadonlySet<Id>, map: ReadonlyMap<Id, Id>, storeyId: Id) {
  const moved = new Set([...ids].filter((id) => m.stairs[id]));
  if (!moved.size) return { stairs: m.stairs, railings: m.railings };
  const stairs = { ...m.stairs };
  for (const id of moved) {
    const s = stairs[id];
    if (s) stairs[id] = { ...s, storeyId, height: heightOn(m, s.height, map, storeyId) };
  }
  const railings = { ...m.railings };
  for (const r of railingsOnStairs(m, moved)) railings[r.id] = { ...r, storeyId };
  return { stairs, railings };
}

/** Kopie (`ids`) patří podlaží `storeyId`; stěny a schodiště i spodek výšky, vršek k desce mimo kopie = pevná výška. */
export function retarget(m: Model, ids: ReadonlySet<Id>, map: ReadonlyMap<Id, Id>, storeyId: Id): Model {
  const elements = { ...m.elements };
  for (const id of ids) {
    const el = elements[id];
    if (!el) continue;
    elements[id] =
      el.category === 'wall'
        ? { ...el, storeyId, height: heightOn(m, el.height, map, storeyId) }
        : { ...el, storeyId };
  }
  const openings = Object.fromEntries(
    Object.entries(m.openings).map(([id, o]) => [id, ids.has(o.hostId) ? { ...o, storeyId } : o]),
  );
  return {
    ...m,
    elements,
    openings,
    ...retargetStairs(m, ids, map, storeyId),
    rooms: retag(m.rooms, ids, storeyId),
    dimensions: retag(m.dimensions, ids, storeyId),
    slabOpenings: retag(m.slabOpenings, ids, storeyId),
    electroElements: retag(m.electroElements, ids, storeyId),
    planLevelDims: retag(m.planLevelDims, ids, storeyId),
    drafts: Object.fromEntries(
      Object.entries(m.drafts).map(([id, d]) => [
        id,
        ids.has(id) ? { ...d, owner: { kind: 'storey' as const, storeyId } } : d,
      ]),
    ),
  };
}

/**
 * Obsah skupiny `groupId` zkopírovaný shodností `t` na podlaží `storeyId` (i přenos do propojené instance
 * na jiném podlaží). Vrací model a členy nové instance (vnořené skupiny jsou už v modelu).
 */
export function copyContentToStorey(
  m: Model,
  groupId: Id,
  t: Similarity,
  storeyId: Id,
  ctx: CommandContext,
): { model: Model; memberIds: Id[] } {
  const before = new Set(Object.keys(m.groups));
  const r = copyGroupContent(m, groupId, compose(translation(FAR), t), ctx);
  const fresh = Object.values(r.model.groups).filter((g) => !before.has(g.id));
  const leaves = r.memberIds.flatMap((id) => (r.model.groups[id] ? leafMembers(r.model, id) : [id]));
  const copies = new Set(leaves);
  let out = retarget(r.model, copies, new Map(), storeyId);
  out = moveSelection(
    out,
    selectionOf(
      out,
      leaves.filter((id) => !out.openings[id]),
    ),
    BACK,
    ctx,
  );
  const back = translation(BACK);
  const groups = { ...out.groups };
  for (const g of fresh) groups[g.id] = { ...g, storeyId, placement: placed(back, g.placement) };
  return { model: { ...out, groups }, memberIds: r.memberIds };
}

/** Nové instance skupiny na podlažích `storeyIds` (stejný typ = propojené). Vrací model a id nových skupin. */
export function copyGroupToStoreys(
  model: Model,
  groupId: Id,
  storeyIds: readonly Id[],
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const g = model.groups[groupId] ?? fail('not-found', `Skupina ${groupId} neexistuje`);
  let m = model;
  const created: Id[] = [];
  for (const storeyId of storeyIds) {
    if (!m.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje`);
    if (storeyId === g.storeyId)
      fail('invalid', 'Skupina už na tomto podlaží je (kopie jde jen na jiná podlaží)');
    const r = copyContentToStorey(m, groupId, translation({ x: 0, y: 0, z: 0 }), storeyId, ctx);
    const { excluded: _e, ...clean } = g;
    const copy: Group = { ...clean, id: ctx.newId(), storeyId, memberIds: r.memberIds };
    m = { ...r.model, groups: { ...r.model.groups, [copy.id]: copy } };
    created.push(copy.id);
  }
  return { model: m, created };
}
