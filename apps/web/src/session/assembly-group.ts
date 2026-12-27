// Seskupit nábytek = nábytková sestava (navrh-skupina-sestava S1, 3.1): Ctrl+G nad samotným volným
// nábytkem vytvoří sestavu (assembly.create), se sestavou ve výběru skupinu; kus vybraný uvnitř sestavy má
// „‹ Nábytková sestava …“ a Esc zpět,
// Ctrl+Shift+G na sestavě ji rozpustí. Model mění jen příkazy jádra (stejné jako pro AI).
import {
  assemblyOfPart,
  assemblyPickIds,
  wholeKind,
  type FurnitureAssembly,
  type Id,
  type Model,
  type WholeKind,
} from '@bim-light/core';
import { selectedAssembly } from './assembly-editor.ts';
import { selectIds } from './groups.ts';
import type { Session } from './session.ts';

/** Co vytvoří Seskupit z výběru (sestava, nebo skupina); within = skupina v režimu úprav. */
export const kindOf = (s: Session, ids: readonly Id[], within?: Id): WholeKind =>
  wholeKind(s.model, ids, within);

/** Popisek tlačítka Seskupit podle výběru (navrh-skupina-sestava 3.1): co vznikne – nábytková sestava, nebo skupina. */
export function groupActionLabel(m: Model, ids: readonly Id[], within?: Id): string {
  return wholeKind(m, ids, within).kind === 'assembly' ? 'Seskupit (N. sestava)' : 'Seskupit do skupiny';
}

/** Věta pod tlačítkem Seskupit: čím se nábytková sestava liší od skupiny. */
export function groupActionNote(m: Model, ids: readonly Id[], within?: Id): string {
  return wholeKind(m, ids, within).kind === 'assembly'
    ? 'Zeptá se na název a spojí kusy do jednoho nábytku: společný sokl, deska, kóty a označení.'
    : 'Prvky se budou jen vybírat a posouvat spolu, každý zůstane samostatný.';
}

/** Sestava jediného vybraného kusu, společného dílu nebo pracovní desky na jejích kusech; jinak null. */
export function innerAssembly(s: Session): FurnitureAssembly | null {
  const [id, ...more] = s.selection.ids();
  if (!id || more.length) return null;
  const w = s.model.worktops[id];
  const owner = w ? w.cabinetIds[0] : id;
  const a = owner ? assemblyOfPart(s.model, owner) : null;
  if (!a || (w && !w.cabinetIds.every((c) => a.memberIds.includes(c)))) return null;
  return assemblyPickIds(s.model, a).length > 1 || w ? a : null;
}

/** Vybere celou sestavu. */
export function selectAssembly(s: Session, a: FurnitureAssembly) {
  selectIds(s, assemblyPickIds(s.model, a));
  s.changed();
}

/** Esc / „‹ Sestava“: výběr zpět na sestavu; true = bylo co vracet. */
export function backToAssembly(s: Session): boolean {
  if (s.menu || s.tool.id !== 'select') return false;
  const a = innerAssembly(s);
  if (!a) return false;
  selectAssembly(s, a);
  return true;
}

/** Ctrl+Shift+G na vybrané sestavě = Rozpustit sestavu (návrh 3.1 bod 4). */
export function dissolveSelected(s: Session): boolean {
  const a = selectedAssembly(s);
  if (!a) return false;
  s.run('assembly.dissolve', { assemblyId: a.id });
  s.changed();
  return true;
}

/** Potvrzení okna Seskupit nad nábytkem: sestava s názvem, vybraná celá. */
export function confirmAssembly(s: Session, memberIds: readonly Id[], name: string) {
  const r = s.run('assembly.create', { memberIds, name });
  const a = r.ok ? s.model.furnitureAssemblies[r.created?.[0] ?? ''] : undefined;
  if (a) selectAssembly(s, a);
  s.changed();
}
