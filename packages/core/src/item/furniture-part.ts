// Díly, které patří ke kusu nábytku (docs/STAV-nabytek-menu.md, E2: čalounění se přidává v editoru jako pracovní deska):
// čalouněný panel na kusu, za ním nebo mezi dvěma kusy a kování na dílcích. S kusem se kopírují, mažou a ukládají do
// knihovny, upravují se v jeho editoru. Věc na nábytku (tiskárna, váza) a spotřebič v přihrádce sem nepatří.
import type { FurnitureAssembly } from '../furniture-assembly/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds } from '../transform/types.ts';
import { itemTemplateOf } from './frame.ts';
import { isFitting } from './functions.ts';
import { isHostedBy, itemHostId } from './host-id.ts';
import { betweenOf, faceOf, slotOf } from './mount-types.ts';
import type { Item } from './types.ts';

export function isFurniturePart(m: Model, it: Item): boolean {
  if (betweenOf(it)) return true;
  if (slotOf(it) || !itemHostId(it)) return false;
  if (itemTemplateOf(m, it)?.panel) return true;
  const h = faceOf(it)?.host;
  return !!h && 'board' in h && isFitting(m.itemTypes?.[it.typeId]);
}

/** Díly, které patří ke kusům `hosts` (skříně, stoly, pracovní desky); mezi kusy jen s oběma. */
export const partsOf = (m: Model, hosts: ReadonlySet<Id>): Item[] =>
  Object.values(m.items ?? {}).filter((it) => isHostedBy(it, hosts) && isFurniturePart(m, it));

/** Panely a díly sestavy: drží na jejích členech, společných dílech nebo deskách, nebo mezi dvěma členy. */
export function itemsOfAssembly(m: Model, a: FurnitureAssembly): Item[] {
  const own = new Set(a.memberIds);
  const hosts = new Set(own);
  for (const c of Object.values(m.cabinets ?? {})) if (c.shared?.assemblyId === a.id) hosts.add(c.id);
  for (const w of Object.values(m.worktops ?? {}))
    if (w.cabinetIds.length && w.cabinetIds.every((id) => own.has(id))) hosts.add(w.id);
  return partsOf(m, hosts);
}

/** Výběr ke kopii doplněný o díly vybraných kusů nábytku. */
export function withFurnitureParts(m: Model, sel: SelectionIds): SelectionIds {
  const hosts = new Set([...(sel.cabinetIds ?? []), ...(sel.worktopIds ?? [])]);
  const parts = hosts.size ? partsOf(m, hosts).map((it) => it.id) : [];
  return parts.length ? { ...sel, itemIds: [...new Set([...(sel.itemIds ?? []), ...parts])] } : sel;
}

/**
 * Panel nebo vlastní díl, který zmizel se svým kusem (kus před příkazem byl a po něm není; mezi kusy až bez obou).
 * Doplňky ze šablon programu (průchodka, blok zásuvek) po smazání stolu zůstanou volně – navrh-jednotny-predmet 3.2.
 */
export function goneWithHost(before: Model, m: Model, it: Item): boolean {
  const own = 'custom' in (before.itemTypes?.[it.typeId]?.source ?? {});
  if (!isFurniturePart(before, it) || !(own || itemTemplateOf(before, it)?.panel)) return false;
  const lost = (id: Id | null | undefined) =>
    !id || (!m.cabinets?.[id] && !m.worktops?.[id] && !!(before.cabinets?.[id] ?? before.worktops?.[id]));
  const between = betweenOf(it);
  return between ? between.cabinets.some((id) => !!id) && between.cabinets.every(lost) : lost(itemHostId(it));
}
