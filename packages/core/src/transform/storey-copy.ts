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
import { planLevelRef } from '../level-dim/plan.ts';
import { heightError, resolveHeight, type HeightBinding, type HeightTop } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { carrierIdsOf, itemOf, itemStorey, kindName, updateItems, type ModelItem } from '../rules/items.ts';
import { nextRoomNumber } from '../room/queries.ts';
import { allRoofs } from '../roof/queries.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { copySelection } from './registry.ts';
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

/** Otvor ve stropě, který vyřízlo vybrané schodiště, se nekopíruje: kopii schodiště ho generátor vyřízne sám. */
function withoutStairHoles(model: Model, sel: SelectionIds): SelectionIds {
  const stairs = new Set(sel.stairIds ?? []);
  const own = (id: Id) => stairs.has(model.slabOpenings[id]?.generator?.generatorId ?? '');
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
  return updateItems(model, spans.keys(), (it) => {
    const h = bindingOf(it) as HeightBinding;
    const map = maps.find((x) => [...x.values()].includes(it.id));
    const slab = h.top.kind === 'slab' ? map?.get(h.top.slabId) : undefined;
    const top = slab && h.top.kind === 'slab' ? { ...h.top, slabId: slab } : h.top;
    const foreign = top.kind === 'slab' && itemStorey(model, it) !== model.elements[top.slabId]?.storeyId;
    if (!foreign && !heightError(model, { ...h, top })) return withTop(it, top);
    return withTop(it, { kind: 'height', value: spans.get(it.id) ?? 0 });
  });
}

/** Číslo kopie místnosti na cílovém podlaží; její dosavadní číslo se mezi obsazená nepočítá. */
function ownNumber(m: Model, roomId: Id, storeyId: Id): string {
  const { [roomId]: _own, ...others } = m.rooms;
  return nextRoomNumber({ ...m, rooms: others }, storeyId);
}

/** Po návratu na místo: místnost dostane číslo cílového podlaží, výšková kóta čte úroveň pod sebou. */
function settle(model: Model, created: readonly Id[], maps: CopyMaps, storeyId: Id): Model {
  let m = model;
  for (const id of created) {
    const room = m.rooms[id];
    if (room) m = { ...m, rooms: { ...m.rooms, [id]: { ...room, number: ownNumber(m, id, storeyId) } } };
    const dim = m.planLevelDims[id];
    if (!dim) continue;
    const next = { ...dim, ref: planLevelRef(m, storeyId, dim.point) };
    m = { ...m, planLevelDims: { ...m.planLevelDims, [id]: next } };
  }
  return m;
}

/**
 * Trám seříznutý střechou se na cílovém podlaží seřízne tamní střechou, leží-li jeho konec pod ní (K7-2);
 * bez střechy zůstane konec kolmý.
 */
function cutByStoreyRoof(m: Model, before: Model, maps: CopyMaps, storeyId: Id): Model {
  const roofs = allRoofs(m).filter((r) => r.storeyId === storeyId);
  const beams = maps
    .flatMap((map) => [...map])
    .flatMap(([from, to]) => {
      const [was, b] = [before.elements[from], m.elements[to]];
      if (was?.category !== 'beam' || b?.category !== 'beam') return [];
      const cutOf = (key: 'startCut' | 'endCut', p: Vec2) => {
        const c = was[key];
        if (b[key] || (c?.kind !== 'roof' && c?.kind !== 'roofPlane')) return {};
        const roof = roofs.find((r) => pointInPolygon(p, r.outline));
        return roof ? { [key]: { ...c, roofId: roof.id } } : {};
      };
      const cuts = { ...cutOf('startCut', b.start), ...cutOf('endCut', b.end) };
      return Object.keys(cuts).length ? [{ ...b, ...cuts }] : [];
    });
  return beams.length ? putElements(m, beams) : m;
}

/**
 * Kopie výběru pro každý vektor do podlaží `storeyId` (vektor může být nulový – na stejné místo v půdorysu).
 * Vrací model, id kopií a mapy původní → kopie. Kopie stěn se v cíli napojí na volné konce tamních stěn.
 */
export function copySelectionToStorey(
  model: Model,
  selection: SelectionIds,
  vs: readonly Vec3[],
  storeyId: Id,
  ctx: CommandContext,
): { model: Model; created: Id[]; maps: CopyMaps } {
  if (!model.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje`);
  const sel = withoutStairHoles(model, selection);
  assertCarried(model, sel);
  const far = vs.map((v) => ({ x: v.x + FAR.x, y: v.y + FAR.y, z: v.z }));
  const r = copySelection(model, sel, far, ctx);
  const spans = spansOf(r.model, r.created);
  const mapped = new Set(r.maps.flatMap((map) => [...map.values()]));
  let m = r.model;
  for (const map of r.maps) m = retarget(m, new Set(map.values()), storeyId);
  const rest = r.created.filter((id) => !mapped.has(id));
  m = fitTops(retarget(m, new Set(rest), storeyId), spans, r.maps);
  m = settle(returnFromFar(m, r.created, ctx), r.created, r.maps, storeyId);
  m = cutByStoreyRoof(relinkToStorey(m, r.created, r.maps, storeyId), model, r.maps, storeyId);
  const walls = r.created.filter((id) => m.elements[id]?.category === 'wall');
  return { model: autoConnect(m, walls, ctx.newId), created: r.created, maps: r.maps };
}
