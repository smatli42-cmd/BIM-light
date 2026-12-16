// Tvar dílce skříně z editoru (atyp A3b, přepínač a3b): Upravit obrys = blok obrysu (cabinet.editBoardOutline)
// a okno Editoru 2D nad ním (Hotovo spustí cabinet.applyBoardOutline); profil hrany a profilové dílce
// z knihovny profilů nebo šablony (profil ze šablony založí týž příkaz, jeden krok Zpět). Model mění jen příkazy.
import type { Id } from '@bim-light/core';
import { openEditor2D } from './editor2d.ts';
import type { Session } from './session.ts';

/** Otevře obrys dílce v okně Editoru 2D; false = dílec nebo blok chybí. */
export function editBoardOutline(s: Session, cabinetId: Id, boardId: string): boolean {
  if (!s.run('cabinet.editBoardOutline', { cabinetId, boardId }).ok) return false;
  const b = s.model.cabinets[cabinetId]?.boards.find((x) => x.id === boardId);
  return !!b?.outlineBlockId && openEditor2D(s, b.outlineBlockId);
}

/** Klíč položky výběru profilu: `t:<šablona>` = šablona, jinak id profilu projektu. */
export const TEMPLATE_KEY = 't:';

/** Parametry profilu z položky výběru: šablona = `template` (profil založí týž příkaz), jinak `profileId`. */
export function profileParam(key: string): { profileId: Id } | { template: string } {
  return key.startsWith(TEMPLATE_KEY) ? { template: key.slice(TEMPLATE_KEY.length) } : { profileId: key };
}
