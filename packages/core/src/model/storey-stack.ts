// Vložení a odebrání podlaží v budově (správa podlaží, vzor Archicad Nastavení podlaží – Vložit nad / pod).
// Budova roste od ±0,000: nad ním se vložením posunou podlaží nad místem vložení nahoru, pod ním (vložení
// pod podzemní nebo pod přízemí) se posunou podlaží pod místem vložení dolů. Smazání to vrátí.
// Vršky „podlaží + N“ (stěny, schodiště, místnosti) se přečíslují tak, aby dál mířily na stejné podlaží; prvek, jehož
// vršek končí přesně na místě vložení, vede k novému podlaží (výška se nezmění, jako Archicad Home + N).
import type { Id } from '../ids/index.ts';
import type { HeightBinding, HeightTop } from './height.ts';
import { storeysOf } from './storeys.ts';
import { omitIds } from './update.ts';
import type { Model, Storey } from './types.ts';
import { ELEMENT_KINDS, rulesFor } from '../rules/cross-rules.ts';
import { itemsOfKind, type ModelItem } from '../rules/items.ts';

/** Kam vložit vůči vybranému podlaží. */
export type InsertWhere = 'above' | 'below';

export interface InsertPlan {
  /** Nové podlaží (bez id a názvu doplní příkaz). */
  readonly elevation: number;
  /** Pořadí nového podlaží v budově odspodu (0 = nejnižší). */
  readonly index: number;
  /** Posun ostatních: podlaží s pořadím ≥ index nahoru (+), nebo s pořadím < index dolů (−). */
  readonly shift: 'up' | 'down';
}

/** Kde nové podlaží výšky `height` vznikne a co se posune. */
export function planInsert(
  stack: readonly Storey[],
  ref: Storey,
  where: InsertWhere,
  height: number,
): InsertPlan {
  const i = stack.findIndex((s) => s.id === ref.id);
  if (where === 'above') return { elevation: ref.elevation + ref.height, index: i + 1, shift: 'up' };
  // Pod podlažím na ±0,000 nebo pod ním roste budova dolů; nad ním se vybrané podlaží zvedne.
  if (ref.elevation <= 0) return { elevation: ref.elevation - height, index: i, shift: 'down' };
  return { elevation: ref.elevation, index: i, shift: 'up' };
}

type Tops = { model: Model; order: Map<Id, number> };
type Bound = { readonly id: Id; readonly height: HeightBinding };

/** Vršek „podlaží + N“ prvku na podlaží s pořadím `base` po vložení (+1) / odebrání (−1) pořadí `at`; `over` = až za ním. */
function rebound(top: HeightTop, base: number, at: number, delta: 1 | -1, over: number): HeightTop {
  if (top.kind !== 'storey' || base >= at) return top;
  const reach = base + top.storeys;
  return reach > over ? { ...top, storeys: top.storeys + delta } : top;
}

/** Přečísluje vršky prvků s vazbou výšky (registr druhů) a místností budovy (pořadí před změnou v `order`). */
function rebindTops({ model, order }: Tops, at: number, delta: 1 | -1, over = at): Model {
  let out = model;
  for (const kind of ELEMENT_KINDS.filter((k) => rulesFor(k).heightBound)) {
    const part = rulesFor(kind).part;
    const records = { ...(out[part] as Readonly<Record<Id, Bound>>) };
    for (const { record } of itemsOfKind(out, kind) as ModelItem[]) {
      const el = record as unknown as Bound;
      const base = order.get(el.height.baseStoreyId);
      if (base === undefined) continue;
      const top = rebound(el.height.top, base, at, delta, over);
      if (top !== el.height.top) records[el.id] = { ...el, height: { ...el.height, top } };
    }
    out = { ...out, [part]: records };
  }
  const rooms = { ...out.rooms };
  for (const r of Object.values(out.rooms)) {
    const base = order.get(r.storeyId);
    const top = base === undefined ? r.top : rebound(r.top, base, at, delta, over);
    if (top !== r.top) rooms[r.id] = { ...r, top };
  }
  return { ...out, rooms };
}

const orderOf = (stack: readonly Storey[]) => new Map(stack.map((s, i) => [s.id, i]));

/** Vloží podlaží `storey` (úroveň podle plánu) a posune ostatní; vršky prvků se přečíslují. */
export function insertStorey(model: Model, storey: Storey, plan: InsertPlan): Model {
  const stack = storeysOf(model, storey.buildingId);
  const m = rebindTops({ model, order: orderOf(stack) }, plan.index, 1);
  const storeys = { ...m.storeys };
  stack.forEach((s, i) => {
    if (plan.shift === 'up' && i >= plan.index)
      storeys[s.id] = { ...s, elevation: s.elevation + storey.height };
    if (plan.shift === 'down' && i < plan.index)
      storeys[s.id] = { ...s, elevation: s.elevation - storey.height };
  });
  storeys[storey.id] = storey;
  return { ...m, storeys };
}

/**
 * Odebere podlaží ze sloupce: nad ±0,000 sjedou podlaží nad ním o jeho výšku dolů, pod ±0,000 vyjedou
 * podlaží pod ním nahoru (opak vložení). Vršky prvků, které jím procházejí, se zkrátí o jedno podlaží.
 */
export function removeStorey(model: Model, s: Storey): Model {
  const stack = storeysOf(model, s.buildingId);
  const at = stack.findIndex((x) => x.id === s.id);
  const m = rebindTops({ model, order: orderOf(stack) }, at, -1);
  const storeys = omitIds(m.storeys, [s.id]) as Record<Id, Storey>;
  const down = s.elevation < 0;
  stack.forEach((x, i) => {
    if (!down && i > at) storeys[x.id] = { ...x, elevation: x.elevation - s.height };
    if (down && i < at) storeys[x.id] = { ...x, elevation: x.elevation + s.height };
  });
  return { ...m, storeys };
}

/**
 * Přidá podlaží na danou úroveň a ostatní nechá stát (storey.create). Vršky „podlaží + N“ se přečíslují, aby prvky,
 * které už stojí, měly dál stejnou výšku (RD-13). Nové podlaží nad celou budovou je nemění; na úrovni nejvyššího
 * podlaží povede vršek budovy k vršku nového (jinak by stěny měly nulovou výšku).
 */
export function addStorey(model: Model, storey: Storey): Model {
  const stack = storeysOf(model, storey.buildingId);
  const next = { ...model, storeys: { ...model.storeys, [storey.id]: storey } };
  const at = storeysOf(next, storey.buildingId).findIndex((s) => s.id === storey.id);
  const last = stack.at(-1);
  if (!last || (at === stack.length && storey.elevation - last.elevation > 0)) return next;
  // Vršek, který končil na podlaží s pořadím `at`, míří dál na ně – proto o jedno dřív než při vložení s posunem.
  return { ...rebindTops({ model, order: orderOf(stack) }, at, 1, at - 1), storeys: next.storeys };
}
