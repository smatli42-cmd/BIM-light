// Kopie výběru na jiné podlaží (revize 50-1; Revit „Vložit zarovnaně na podlaží“, Archicad vložení do jiného
// podlaží): stejná cesta jako kopie podlaží a kopie skupiny na podlaží – kopie vznikne daleko mimo výkres,
// aby se nenapojila na originál, převáže se na cílové podlaží (`retarget`) a vrátí se na místo. Výšky zůstanou
// vůči podlaží stejné (základ 12); prvek bez svého nositele se nekopíruje – příkaz se odmítne celý.
import type { CommandContext } from '../commands/types.ts';
import { fail } from '../commands/types.ts';
import { autoConnect } from '../commands/wall/instantiate.ts';
import { FAR, retarget, returnFromFar } from '../group/storeys.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { copiedLevelRef } from '../level-dim/plan.ts';
import { heightError, resolveHeight, type HeightBinding, type HeightTop } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { carrierIdsOf, itemOf, itemStorey, kindName, updateItems, type ModelItem } from '../rules/items.ts';
import { copiedRoomNumber } from '../room/copied-number.ts';
import { nextRoomNumber, storeyNumber } from '../room/queries.ts';
import type { Room } from '../room/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { copySelection } from './registry.ts';
import { storeyMap, type StoreyMap } from './storey-map.ts';
import { relinkToStorey } from './storey-relink.ts';
import type { CopyMaps, SelectionIds, Vec3 } from './types.ts';

/** Nositel v hlášce: [s čím, co vybrat]. */
export const CARRIER: Partial<Record<ElementKind, readonly [string, string]>> = {
  wall: ['se stěnou', 'stěnu'],
  slab: ['s deskou', 'desku'],
  roof: ['se střechou', 'střechu'],
  stair: ['se schodištěm', 'schodiště'],
};

const idsIn = (sel: SelectionIds): Id[] => Object.values(sel).flatMap((x) => [...(x ?? [])]);

/** Leží některý vybraný prvek na jiném podlaží než `storeyId`? (Řez patří budově – nepočítá se.) */
export function leavesStorey(model: Model, sel: SelectionIds, storeyId: Id): boolean {
  return idsIn(sel).some((id) => {
    const it = itemOf(model, id);
    const home = it && itemStorey(model, it);
    return !!home && home !== storeyId;
  });
}

/**
 * Otvor ve stropě, který vyřízlo vybrané schodiště, se bez svého stropu nekopíruje: kopii schodiště ho generátor
 * vyřízne sám. Se stropem jde s ním – drží na něm kóty.
 */
function withoutStairHoles(model: Model, sel: SelectionIds): SelectionIds {
  const stairs = new Set(sel.stairIds ?? []);
  const slabs = new Set(sel.slabIds ?? []);
  const own = (id: Id) => {
    const o = model.slabOpenings[id];
    return stairs.has(o?.generator?.generatorId ?? '') && !o?.hostIds.every((h) => slabs.has(h));
  };
  return sel.slabOpeningIds ? { ...sel, slabOpeningIds: sel.slabOpeningIds.filter((id) => !own(id)) } : sel;
}

/** Každý vybraný prvek má ve výběru i své nositele (stěnu, desku, schodiště); jinak se příkaz odmítne. */
function assertCarried(model: Model, sel: SelectionIds): void {
  const ids = new Set(idsIn(sel));
  for (const id of ids) {
    const it = itemOf(model, id);
    const missing = it && carrierIdsOf(it).find((c) => !ids.has(c));
    if (!it || !missing) continue;
    const carrier = itemOf(model, missing);
    const [withWhat, what] = (carrier && CARRIER[carrier.kind]) ?? ['s prvkem, na kterém leží', 'ten prvek'];
    fail('invalid', `${kindName(it.kind)[0]} se na jiné podlaží kopíruje jen ${withWhat} – vyber i ${what}.`);
  }
}

/** Vazba výšky prvku (stěna, schodiště podle registru; místnost má vršek zvlášť); null = výšku nemá. */
export function bindingOf(it: ModelItem): HeightBinding | null {
  if (rulesFor(it.kind).heightBound) return (it.record as { height: HeightBinding }).height;
  if (it.kind !== 'room') return null;
  return { baseStoreyId: it.record.storeyId, baseOffset: it.record.floorOffset ?? 0, top: it.record.top };
}

/** Záznam prvku s jiným vrškem výšky. */
export const withTop = (it: ModelItem, top: HeightTop): ModelItem['record'] =>
  (it.kind === 'room'
    ? { ...it.record, top }
    : { ...it.record, height: { ...bindingOf(it), top } }) as ModelItem['record'];

/** Výšky kopií (vršek − spodek) ještě na původním podlaží. */
export function spansOf(model: Model, ids: readonly Id[]): Map<Id, number> {
  const out = new Map<Id, number>();
  for (const id of ids) {
    const it = itemOf(model, id);
    const h = it && bindingOf(it);
    if (!h) continue;
    const r = resolveHeight(model, h);
    out.set(id, r.top - r.bottom);
  }
  return out;
}

/**
 * Vršky kopií na cílovém podlaží: vršek místnosti k desce jde za kopií desky; vršek, který na cílovém
 * podlaží neplatí (deska se nekopíruje, „podlaží + N“ nad cílem není), se změní na pevnou výšku.
 */
export function fitTops(model: Model, spans: ReadonlyMap<Id, number>, maps: CopyMaps): Model {
  const made = new Set(maps.flatMap((map) => [...map.values()]));
  return updateItems(model, spans.keys(), (it) => {
    const h = bindingOf(it) as HeightBinding;
    const map = maps.find((x) => [...x.values()].includes(it.id));
    const slab = h.top.kind === 'slab' ? map?.get(h.top.slabId) : undefined;
    const copied = h.top.kind === 'slab' && made.has(h.top.slabId);
    const top = slab && h.top.kind === 'slab' ? { ...h.top, slabId: slab } : h.top;
    const own = slab !== undefined || copied;
    const foreign =
      top.kind === 'slab' && !own && itemStorey(model, it) !== model.elements[top.slabId]?.storeyId;
    if (!foreign && !heightError(model, { ...h, top })) return withTop(it, top);
    return withTop(it, { kind: 'height', value: spans.get(it.id) ?? 0 });
  });
}

/** Číslo kopie místnosti na cílovém podlaží; její dosavadní číslo se mezi obsazená nepočítá. */
function ownNumber(m: Model, roomId: Id, storeyId: Id, src: Room | undefined): string {
  const { [roomId]: _own, ...others } = m.rooms;
  const free = { ...m, rooms: others };
  const kept = src && copiedRoomNumber(free, src.number, storeyNumber(m, src.storeyId), storeyId);
  return kept ?? nextRoomNumber(free, storeyId);
}

/** Po návratu na místo: místnost dostane číslo cílového podlaží, výšková kóta čte úroveň pod sebou. */
function settle(model: Model, before: Model, created: readonly Id[], maps: CopyMaps): Model {
  let m = model;
  const source = new Map(maps.flatMap((map) => [...map].map(([a, b]) => [b, a] as const)));
  const own = new Map(created.map((id) => [id, id]));
  for (const id of created) {
    const room = m.rooms[id];
    const src = before.rooms[source.get(id) ?? ''];
    if (room)
      m = { ...m, rooms: { ...m.rooms, [id]: { ...room, number: ownNumber(m, id, room.storeyId, src) } } };
    const dim = m.planLevelDims[id];
    if (!dim) continue;
    const next = { ...dim, ref: copiedLevelRef(m, dim, dim.storeyId, own) };
    m = { ...m, planLevelDims: { ...m.planLevelDims, [id]: next } };
  }
  return m;
}

/**
 * Trám seříznutý střechou se na cílovém podlaží seřízne tamní střechou, leží-li jeho konec pod ní (K7-2);
 * bez střechy zůstane konec kolmý.
 */
function cutByStoreyRoof(m: Model, before: Model, maps: CopyMaps): Model {
  const roofs = allRoofs(m);
  const beams = maps
    .flatMap((map) => [...map])
    .flatMap(([from, to]) => {
      const [was, b] = [before.elements[from], m.elements[to]];
      if (was?.category !== 'beam' || b?.category !== 'beam') return [];
      const cutOf = (key: 'startCut' | 'endCut', p: Vec2) => {
        const c = was[key];
        if (b[key] || (c?.kind !== 'roof' && c?.kind !== 'roofPlane')) return {};
        const roof = roofs.find((r) => r.storeyId === b.storeyId && pointInPolygon(p, r.outline));
        return roof ? { [key]: { ...c, roofId: roof.id } } : {};
      };
      const cuts = { ...cutOf('startCut', b.start), ...cutOf('endCut', b.end) };
      return Object.keys(cuts).length ? [{ ...b, ...cuts }] : [];
    });
  return beams.length ? putElements(m, beams) : m;
}

type Copied = { readonly model: Model; readonly created: readonly Id[]; readonly maps: CopyMaps };
const copiesOf = (r: Copied): Id[] => [...r.maps.flatMap((map) => [...map.values()]), ...r.created];

/** Kopie podle podlaží, na které patří (kopie zatím leží na podlaží předlohy). */
function byStorey(r: Copied, storeys: StoreyMap, targetId: Id): Map<Id, Set<Id>> {
  const out = new Map<Id, Set<Id>>();
  for (const id of copiesOf(r)) {
    const it = itemOf(r.model, id);
    const to = storeys.get((it && itemStorey(r.model, it)) ?? '') ?? targetId;
    out.set(to, (out.get(to) ?? new Set<Id>()).add(id));
  }
  return out;
}

/**
 * Kopie výběru pro každý vektor do podlaží `storeyId` (vektor může být nulový – na stejné místo v půdorysu).
 * Výběr z víc podlaží zůstane nad sebou (storey-map.ts). Vrací model, id kopií, mapy původní → kopie a podlaží. Kopie stěn se v cíli napojí na volné konce tamních stěn.
 */
export function copySelectionToStorey(
  model: Model,
  selection: SelectionIds,
  vs: readonly Vec3[],
  storeyId: Id,
  ctx: CommandContext,
): { model: Model; created: Id[]; maps: CopyMaps; storeys: StoreyMap } {
  if (!model.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje`);
  const sel = withoutStairHoles(model, selection);
  assertCarried(model, sel);
  const storeys = storeyMap(model, idsIn(sel), storeyId);
  const far = vs.map((v) => ({ x: v.x + FAR.x, y: v.y + FAR.y, z: v.z }));
  const r = copySelection(model, sel, far, ctx);
  const spans = spansOf(r.model, r.created);
  let m = r.model;
  for (const [to, ids] of byStorey(r, storeys, storeyId)) m = retarget(m, ids, to, new Set(copiesOf(r)));
  m = settle(returnFromFar(fitTops(m, spans, r.maps), r.created, ctx), model, r.created, r.maps);
  for (const to of new Set(storeys.values())) m = relinkToStorey(m, r.created, r.maps, to);
  m = cutByStoreyRoof(m, model, r.maps);
  const walls = r.created.filter((id) => m.elements[id]?.category === 'wall');
  return { model: autoConnect(m, walls, ctx.newId), created: r.created, maps: r.maps, storeys };
}
