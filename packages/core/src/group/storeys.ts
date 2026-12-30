// Kopie instance skupiny na jiná podlaží (skupiny-rozbor 16, Revit Vložit zarovnaně na vybraná podlaží):
// prvky se zkopírují na stejné místo v půdorysu, patří cílovému podlaží a výšky zůstanou vůči podlaží stejné
// (odsazení od podlaží; vršek „N podlaží nad“ zůstane). Vršek navázaný na desku mimo skupinu se převede na
// pevnou výšku. Kopie se dělá daleko mimo výkres a pak vrátí na místo, aby se nenapojila na originál.
import { placeHosts } from '../beam/carry.ts';
import { dropPlace } from '../beam/follow.ts';
import type { CommandContext } from '../commands/types.ts';
import { fail } from '../commands/types.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight, type HeightBinding } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { levelsWithRoom } from '../transform/movers-ceiling.ts';
import { moveSelection, selectionSize } from '../transform/registry.ts';
import { fitTops, spansOf } from '../transform/storey-copy.ts';
import { copyGroupContent, translation } from './copy.ts';
import { compose, placed, type Similarity } from './placement.ts';
import { expandMember, leafMembers } from './members.ts';
import { railingsOnStairs } from './stairs.ts';
import { withCopiedNumber } from '../room/copied-number.ts';
import type { Room } from '../room/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { selectionByKind, updateItems } from '../rules/items.ts';
import type { Group } from './types.ts';

/** Odkladiště daleko mimo výkres: kopie tam vznikne, aby se nenapojila na originál, a pak se vrátí. */
export const FAR = { x: 1e7, y: 0, z: 0 };
const BACK = { x: -FAR.x, y: 0, z: 0 };

/**
 * Vrátí kopie (`ids`) z odkladiště na místo. Otvory ve stěnách jdou se stěnou; kóty se neposouvají – jsou
 * navázané na prvky a kopie kóty se do odkladiště neposunula (posun by odnesl kótovací čáru, revize 50-1).
 */
export function returnFromFar(m: Model, ids: readonly Id[], ctx: CommandContext): Model {
  const { dimensionIds: _d, ...sel } = selectionByKind(
    m,
    ids.filter((id) => !m.openings[id]),
  );
  if (!selectionSize(sel)) return m;
  // Trám drží umístění, jen když se s ním zkopírovali i jeho hostitelé (pozednice a zeď, RD-85).
  const copies = new Set(ids);
  const beams = (sel.beamIds ?? []).flatMap((id) => {
    const b = m.elements[id];
    const free = b?.category === 'beam' && b.place && !placeHosts(b.place).every((h) => copies.has(h));
    return free ? [dropPlace(b)] : [];
  });
  const back = moveSelection(putElements(m, beams), sel, BACK, ctx);
  return levelsWithRoom(roomSlabsBack(m, back, sel.slabIds ?? []), sel.ceilingIds ?? [], BACK);
}

/**
 * Deska podle místnosti se sama neposouvá (obrys jí přepočítá až místnost po příkazu); tady se vrací celá kopie,
 * aby úroveň pod výškovou kótou i otvory našly desku na místě, ne v odkladišti.
 */
function roomSlabsBack(far: Model, back: Model, slabIds: readonly Id[]): Model {
  const shift = (pts: readonly Vec2[]) => pts.map((p) => add(p, BACK));
  const slabs = slabIds.flatMap((id) => {
    const [was, s] = [far.elements[id], back.elements[id]];
    if (s?.category !== 'slab' || !s.link || was !== s) return [];
    return [{ ...s, outline: shift(s.outline), ...(s.holes && { holes: s.holes.map(shift) }) }];
  });
  return slabs.length ? putElements(back, slabs) : back;
}

/** Vazba výšky na cílovém podlaží: vršek k desce mimo kopie se převede na pevnou výšku. */
function heightOn(m: Model, h: HeightBinding, copies: ReadonlySet<Id>, storeyId: Id): HeightBinding {
  if (h.top.kind !== 'slab') return { ...h, baseStoreyId: storeyId };
  // Vršek k desce kopírované zároveň už míří na její kopii (transform/relink-copies.ts, RD-31).
  if (copies.has(h.top.slabId)) return { ...h, baseStoreyId: storeyId };
  const r = resolveHeight(m, h);
  const top = { kind: 'height' as const, value: r.top - r.bottom };
  return { ...h, baseStoreyId: storeyId, top };
}

/**
 * Kopie (`ids`) patří podlaží `storeyId`. Kam se podlaží zapisuje, říká registr druhů (sloupec `home`); prvky
 * s vazbou výšky (stěna, schodiště) dostanou i spodek výšky, vršek k desce mimo kopie = pevná výška.
 * `copies` = všechny kopie, jde-li část výběru na jiné podlaží. S hostitelem jdou otvory ve stěnách, vpusti a zábradlí, která jsou jen na kopírovaných schodištích (revize 08-1).
 */
export function retarget(m: Model, ids: ReadonlySet<Id>, storeyId: Id, copies: ReadonlySet<Id> = ids): Model {
  const stairs = new Set([...ids].filter((id) => m.stairs[id]));
  const carried = [
    ...Object.values(m.openings).filter((o) => ids.has(o.hostId)),
    ...Object.values(m.drains).filter((d) => ids.has(d.hostId)),
    ...railingsOnStairs(m, stairs),
  ].map((x) => x.id);
  const out = updateItems(m, [...ids, ...carried], (it) => {
    const r = rulesFor(it.kind);
    if (r.home === 'owner') return { ...it.record, owner: { kind: 'storey', storeyId } } as typeof it.record;
    if (r.home !== 'storey') return it.record;
    const rec = { ...it.record, storeyId };
    const h = r.heightBound ? (it.record as { height: HeightBinding }).height : null;
    return (h ? { ...rec, height: heightOn(m, h, copies, storeyId) } : rec) as typeof it.record;
  });
  return withAssemblyStorey(out, ids, storeyId);
}

/** Sestavy, jejichž členové jsou mezi kopiemi, patří cílovému podlaží (S2 – sestava ve skupině). */
function withAssemblyStorey(m: Model, copies: ReadonlySet<Id>, storeyId: Id): Model {
  const moved = Object.values(m.furnitureAssemblies ?? {}).filter((a) =>
    a.memberIds.some((id) => copies.has(id)),
  );
  if (!moved.length) return m;
  const furnitureAssemblies = { ...m.furnitureAssemblies };
  for (const a of moved) furnitureAssemblies[a.id] = { ...a, storeyId };
  return { ...m, furnitureAssemblies };
}

/** Místnosti kopie dostanou čísla cílového podlaží (obsah instancí je ve stejném pořadí; zkušební stavby 10-4). */
function numberRooms(m: Model, before: Model, groupId: Id, copies: readonly Id[]): Model {
  const source = leafMembers(before, groupId).flatMap((id) => before.rooms[id] ?? []);
  const rooms = copies.filter((id) => m.rooms[id]);
  // Napřed uvolnit čísla přidělená na podlaží zdroje, jinak by je kopie brala za obsazená.
  const free = { ...m.rooms };
  for (const id of rooms) free[id] = { ...(free[id] as Room), number: '' };
  return rooms.reduce(
    (acc, id, i) => withCopiedNumber(acc, source.length === rooms.length ? source[i] : undefined, id),
    { ...m, rooms: free },
  );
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
  const leaves = r.memberIds.flatMap((id) =>
    r.model.groups[id] ? leafMembers(r.model, id) : expandMember(r.model, id),
  );
  const copies = new Set(leaves);
  // Vršek, který na cílovém podlaží neplatí („podlaží + 2“ v nejvyšším patře), = stejná výška pevně (RD-50).
  const fitted = fitTops(retarget(r.model, copies, storeyId), spansOf(r.model, leaves), []);
  const out = numberRooms(returnFromFar(fitted, leaves, ctx), m, groupId, leaves);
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
