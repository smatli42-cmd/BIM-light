// Přepočet typů a kusů po změně vlastní šablony (navrh-p2b-sablony 4.4): nová míra dostane výchozí hodnotu,
// odebraná míra z kusu zmizí, hodnota mimo nový rozsah se upraví a ohlásí (kus, míra, stará → nová). Kus,
// který po změně neprojde kontrolou šablony, drží stará tělesa a nese chybu (`Item.stale`).
import { furnitureMarks } from '../../furniture/marks.ts';
import type { Id } from '../../ids/index.ts';
import { customItemTemplate } from '../../item-template/adapter.ts';
import { FUNCTION_RULES, typeFunctionFields } from '../../item/functions.ts';
import type { CustomTemplate } from '../../item-template/custom-types.ts';
import { resolveMeasures, type MeasureAdjust } from '../../item-template/measures.ts';
import { ownShape } from '../../item/frame.ts';
import { isUpright } from '../../item/mount-types.ts';
import type { Item, ItemParams, ItemType } from '../../item/types.ts';
import { SEATING_NAMES } from '../../item/seating/types.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import type { ItemMountKind } from '../../item-template/custom-types.ts';
import { partUses, usesText } from '../../cabinet/part-uses.ts';
import { partMountOf } from '../../item-template/furniture-part.ts';
import { refitTables } from '../cabinet/part-refit.ts';

/** Uložení, které kus právě má (bez `mount` = volně). */
function storedMount(it: Item): ItemMountKind {
  const m = it.mount;
  if (!m) return 'free';
  if (m.kind === 'slot') return 'slot';
  if (m.kind === 'between') return m.pose === 'seat' ? 'faceTop' : 'faceSide';
  return isUpright(m.side) ? 'faceSide' : m.side === 'bottom' ? 'faceBottom' : 'faceTop';
}

/**
 * Nová definice musí dovolit každé uložení, které kusy šablony mají – odebrat ho nejde, dokud ho kus používá
 * (jako u vložené rodiny v Revitu; Rozhodl Code PS2 12).
 */
export function checkMountsKept(m: Model, t: CustomTemplate): void {
  const allowed: readonly ItemMountKind[] = customItemTemplate(t).mounts ?? ['free'];
  const old = m.itemTemplates[t.id];
  // Kus, který uložení ztratil jinak (smazaný stůl), úpravám šablony nebrání – hlídá se jen odebrané uložení.
  const had: readonly ItemMountKind[] = (old && customItemTemplate(old).mounts) ?? ['free'];
  const typeIds = new Set(typesUsing(m, t.id).map((x) => x.id));
  const used = new Map<ItemMountKind, number>();
  for (const it of Object.values(m.items).filter((i) => typeIds.has(i.typeId))) {
    const k = storedMount(it);
    if (!allowed.includes(k) && had.includes(k)) used.set(k, (used.get(k) ?? 0) + 1);
  }
  if (used.size)
    fail(
      'invalid-params',
      `definition.mounts: uložení ${[...used].map(([k, n]) => `${k} (${n} ks)`).join(', ')} používají kusy – ` +
        'nejdřív je přesuň nebo smaž',
    );
  // Vlastní madlo (STAV-p2b KOV 5): uložení front nejde odebrat, dokud typ šablony je úchytkou skříní.
  const mount = partMountOf(t);
  const lost = partUses(m, typeIds).filter((u) => u.mount !== mount);
  const fronts = lost.filter((u) => u.mount === 'front').length;
  if (lost.length && !fronts)
    fail(
      'invalid-params',
      `definition.mounts: předmět používá ${usesText(lost)} – nejdřív tam vyber jiný díl`,
    );
  if (fronts)
    fail(
      'invalid-params',
      `definition.mounts: uložení front používají úchytky ${fronts} skříní – nejdřív jim nastav jinou úchytku`,
    );
}

interface Refitted {
  readonly params: ItemParams;
  readonly adjusted: readonly MeasureAdjust[];
  readonly dropped: readonly string[];
  /** Volby, které šablona už nemá (platí výchozí). */
  readonly options: readonly string[];
}

/** Míry podle nové definice: nové = výchozí, odebrané pryč, mimo rozsah / krok upravené. */
export function refitParams(t: CustomTemplate, old: ItemParams): Refitted {
  const keys = new Set(t.params.map((p) => p.key));
  const kept = Object.fromEntries(Object.entries(old).filter(([k]) => keys.has(k)));
  const r = resolveMeasures(t.params, kept);
  return {
    params: Object.fromEntries(r.values) as ItemParams,
    adjusted: r.adjusted,
    dropped: Object.keys(old).filter((k) => !keys.has(k)),
    options: t.params
      .filter((p) => p.options && p.key in kept && r.values.get(p.key) !== kept[p.key])
      .map((p) => `${p.key} ${kept[p.key]} → ${r.values.get(p.key)} (volba v šabloně už není)`),
  };
}

const usesTemplate = (t: ItemType, id: Id) => 'custom' in t.source && t.source.custom === id;

/** Kus s mírami nové šablony; neprojde-li kontrolou, drží starý tvar s chybou. */
function refitItem(
  before: Model,
  m: Model,
  t: CustomTemplate,
  it: Item,
  r: Refitted,
): { item: Item; problem: string | null } {
  const tpl = customItemTemplate(t, m.profiles);
  const problem = tpl.check(r.params);
  const { stale: _old, ...base } = it;
  const rest = base;
  if (!problem) return { item: { ...rest, params: r.params }, problem: null };
  const shape = ownShape(before, it);
  return {
    item: { ...rest, params: r.params, ...(shape && { stale: { message: problem, shape } }) },
    problem,
  };
}

/** Materiály typu bez skupin, které šablona právě ztratila (jinak by dál držely materiál). */
function keptMaterials(before: Model, t: CustomTemplate, x: ItemType): ItemType['materials'] {
  const now = new Set(t.roles.map((r) => r.key));
  const gone = (before.itemTemplates[t.id]?.roles ?? []).filter((r) => !now.has(r.key)).map((r) => r.key);
  if (!gone.some((k) => k in x.materials)) return x.materials;
  return Object.fromEntries(Object.entries(x.materials).filter(([k]) => !gone.includes(k)));
}

/**
 * Model se šablonou `t` (už uloženou v `m`) a přepočtenými typy a kusy; `before` = model před změnou (starý
 * tvar kusů). Vrací hlášky pro uživatele i AI.
 */
export function refitTemplate(before: Model, m: Model, t: CustomTemplate): { model: Model; notes: string[] } {
  const types = Object.values(m.itemTypes).filter((x) => usesTemplate(x, t.id));
  if (!types.length) return { model: m, notes: [] };
  const typeIds = new Set(types.map((x) => x.id));
  const itemTypes = { ...m.itemTypes };
  const tpl = customItemTemplate(t, m.profiles);
  const fn = typeFunctionFields(tpl);
  const notes: string[] = [];
  for (const x of types) {
    // Typ = kopie šablony: funkce i IFC jdou ze šablony; neelektrická funkce zahodí elektro typ (Rozhodl Code J4 10).
    const { ifcClass: _was, electroTypeId, seating, ...rest } = x;
    const keep = electroTypeId && FUNCTION_RULES[fn.function].electro ? { electroTypeId } : {};
    const seat = seating && tpl.seating?.kinds.includes(seating.kind) ? { seating } : {};
    if (seating && !seat.seating)
      notes.push(
        `Typ ${x.mark}: osazení „${SEATING_NAMES[seating.kind]}“ šablona už nedovoluje – platí výchozí`,
      );
    itemTypes[x.id] = {
      ...rest,
      ...fn,
      ...keep,
      ...seat,
      params: refitParams(t, x.params).params,
      materials: keptMaterials(before, t, x),
    };
  }
  const marks = furnitureMarks(before);
  const items = { ...m.items };
  const dropped = new Map<string, number>();
  for (const it of Object.values(m.items).filter((i) => typeIds.has(i.typeId))) {
    const r = refitParams(t, it.params);
    const out = refitItem(before, m, t, it, r);
    items[it.id] = out.item;
    const who = marks.get(it.id) ?? it.id;
    for (const a of r.adjusted) notes.push(`${who}: ${a.key} ${a.from} → ${a.to} (mimo rozsah šablony)`);
    for (const o of r.options) notes.push(`${who}: ${o}`);
    for (const k of r.dropped) dropped.set(k, (dropped.get(k) ?? 0) + 1);
    if (out.problem) notes.push(`${who}: ${out.problem} – kus drží starý tvar, oprav míry nebo šablonu`);
  }
  for (const [k, n] of dropped) notes.push(`Míra ${k} odebrána ze šablony – zmizela z ${n} ks`);
  const tables = refitTables({ ...m, itemTypes, items }, typeIds);
  return { model: tables.model, notes: [...notes, ...tables.notes] };
}

/** Typy, které šablonu používají (smazat ji nejde). */
export const typesUsing = (m: Model, id: Id): ItemType[] =>
  Object.values(m.itemTypes).filter((x) => usesTemplate(x, id));
