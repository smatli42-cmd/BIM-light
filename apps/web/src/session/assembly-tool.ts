// Nástroje levého panelu sestavy (menu nábytku E6): společný díl od prvního kusu do posledního, spotřebič do skříňky
// a výřez pracovní desky klikem. Kus se ukazuje v kresbě i v seznamu kusů. Jen stav rozhraní; zapisuje jeden příkaz, stejný jako AI.
import {
  rowMembers,
  SHARED_DEFAULTS,
  slotOf,
  type FurnitureAssembly,
  type Id,
  type ItemTemplateId,
  type SharedPartKind,
} from '@bim-light/core';
import { kitchenFit, refuse } from './appliance-fit.ts';
import { pickedSpacesOf, pickSpaces } from './cabinet-board.ts';
import type { Session } from './session.ts';

export type AsmTool =
  | {
      readonly kind: 'range';
      readonly aId: Id;
      /** Dlaždice, která nástroj zapnula. */
      readonly tile: string;
      readonly part: SharedPartKind;
      readonly first: Id | null;
    }
  | { readonly kind: 'slot'; readonly aId: Id; readonly tile: string; readonly template: ItemTemplateId }
  | { readonly kind: 'cutout'; readonly aId: Id; readonly tile: string; readonly worktopId: Id };

let tool: AsmTool | null = null;
export const asmToolOf = (aId: Id): AsmTool | null => (tool?.aId === aId ? tool : null);

/** Co dělá klik s nástrojem v ruce (karta panelu i spodní lišta); null = nástroj neběží. */
export function asmToolHint(aId: Id): string | null {
  const t = asmToolOf(aId);
  if (!t) return null;
  if (t.kind === 'cutout')
    return 'Klikněte do desky, kam výřez přijde. Přichytí se k hranám desky, osám skříněk a výřezům, Alt volně.';
  if (t.kind === 'slot') return 'Klikněte na skříňku, do které spotřebič přijde.';
  if (t.part === 'sideCover') return 'Klikněte na krajní kus, ke kterému bok přijde.';
  return t.first ? 'Teď klikněte na poslední kus.' : 'Klikněte na první kus, potom na poslední.';
}

/** Sestava, ve které má příští společný díl vést od kusu do kusu; jinak jde hned přes celou sestavu nebo výběr. */
let span: Id | null = null;
export const spanByPieces = (aId: Id): boolean => span === aId;
export function setSpanByPieces(s: Session, aId: Id, on: boolean) {
  span = on ? aId : null;
  if (!on && asmToolOf(aId)?.kind === 'range') tool = null;
  s.changed();
}

export function setAsmTool(s: Session, next: AsmTool | null) {
  tool = next;
  s.changed();
}

/** Zahodí nástroj bez překreslení (zavřený editor). */
export function dropAsmTool(aId: Id) {
  if (span === aId) span = null;
  if (tool?.aId === aId) tool = null;
}

/** Ukončí nástroj; vrací, jestli běžel (Esc ho pak spotřebuje). */
export function stopAsmTool(s: Session, aId: Id): boolean {
  if (!asmToolOf(aId)) return false;
  setAsmTool(s, null);
  return true;
}

/** Společný díl od kusu do kusu; null = příkaz odmítl a řekl proč. */
export function addShared(
  s: Session,
  a: FurnitureAssembly,
  part: SharedPartKind,
  ids: readonly Id[] = [],
): Id | null {
  const row = (['lower', 'upper', 'all'] as const).find((r) => {
    const own = rowMembers(s.model, a, r).map((c) => c.id);
    return ids.every((id) => own.includes(id));
  });
  const order = rowMembers(s.model, a, row ?? 'all').map((c) => c.id);
  const picked = order.filter((id) => ids.includes(id));
  const [from, to] = [picked[0], picked.at(-1)];
  // Krycí bok patří na kraj: u posledního kusu řady vpravo, jinak vlevo.
  const right = part === 'sideCover' && !!to && to === order.at(-1) && order.length > 1;
  const r = s.run('assembly.addSharedPart', {
    ...{ assemblyId: a.id, kind: part },
    ...(ids.length > 0 && { row: row ?? SHARED_DEFAULTS[part].row, from, to }),
    ...(right && { face: 'right' }),
  });
  return (r.ok && r.created[0]) || null;
}

/**
 * Spotřebič do vybrané přihrádky skříňky, bez ní do té, která sedí nejlíp; spodní skříňka se mu přizpůsobí. Pak přihrádku
 * vybere, aby panel ukázal niku. false = nevložen.
 */
export function placeInSlot(s: Session, cabinetId: Id, template: ItemTemplateId): boolean {
  if (refuse(s, cabinetId, template)) return false;
  const [path] = pickedSpacesOf(cabinetId);
  const mount = { kind: 'slot', cabinetId, ...(path && { path }), rebuild: kitchenFit() };
  const r = s.run('item.place', { template, mount });
  const at = r.ok ? slotOf(s.model.items[r.created[0] as Id] ?? {})?.path : null;
  if (at) pickSpaces(s, cabinetId, [at]);
  return r.ok;
}

/**
 * Klik na kus se spotřebičem v ruce ho tam osadí. Při natahování společného dílu: první kus se jen označí, druhý díl vloží. Vrací, co vybrat;
 * undefined = nástroj klik nepřevzal.
 */
export function rangeClick(s: Session, aId: Id, id: Id | null): Id | null | undefined {
  const t = asmToolOf(aId);
  const a = s.model.furnitureAssemblies[aId];
  if (!t || t.kind === 'cutout' || !a || !id || !a.memberIds.includes(id)) return undefined;
  if (t.kind === 'slot') {
    if (!s.model.cabinets[id]?.corpus) return undefined;
    tool = null;
    placeInSlot(s, id, t.template);
    return id;
  }
  const first = t.first && a.memberIds.includes(t.first) ? t.first : null;
  if (!first && t.part !== 'sideCover') {
    tool = { ...t, first: id };
    return id;
  }
  tool = null;
  span = null; // volba platí pro jeden díl
  return addShared(s, a, t.part, first ? [first, id] : [id]) ?? id;
}
