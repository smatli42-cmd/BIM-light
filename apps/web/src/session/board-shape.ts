// Tvar dílce skříně z editoru (atyp A3b, přepínač a3b): Upravit obrys = blok obrysu (cabinet.editBoardOutline)
// a okno Editoru 2D nad ním (Hotovo spustí cabinet.applyBoardOutline); profil hrany a profilové dílce
// z knihovny profilů nebo šablony (profil ze šablony založí týž příkaz, jeden krok Zpět). Model mění jen příkazy.
import type { Id, PartPlane } from '@bim-light/core';
import { openEditor2D } from './editor2d.ts';
import type { Session } from './session.ts';

/** Otevře obrys dílce v okně Editoru 2D; false = dílec nebo blok chybí. */
export function editBoardOutline(s: Session, cabinetId: Id, boardId: string): boolean {
  if (!s.run('cabinet.editBoardOutline', { cabinetId, boardId }).ok) return false;
  const b = s.model.cabinets[cabinetId]?.boards.find((x) => x.id === boardId);
  return !!b?.outlineBlockId && openEditor2D(s, b.outlineBlockId);
}

/** Otevře dráhu lišty v okně Editoru 2D (plane = jiná rovina: dráha začne výchozí čarou); false = chybí. */
export function editProfilePath(
  s: Session,
  cabinetId: Id,
  partId: string,
  plane?: PartPlane,
  /** Těsně před otevřením okna: sloučit přípravné kroky (okno si pak bere značku pro Hotovo a Zahodit). */
  ready?: () => void,
): boolean {
  if (!s.run('cabinet.editProfilePath', { cabinetId, partId, ...(plane && { plane }) }).ok) return false;
  ready?.();
  const part = s.model.cabinets[cabinetId]?.profileParts?.find((x) => x.id === partId);
  return !!part?.pathBlockId && openEditor2D(s, part.pathBlockId);
}

/** Otevře dráhu ohýbané desky (A3d) v okně Editoru 2D; false = deska nebo blok chybí. */
export function editBentPath(s: Session, cabinetId: Id, id: string): boolean {
  if (!s.run('cabinet.editBentPath', { cabinetId, id }).ok) return false;
  const b = s.model.cabinets[cabinetId]?.bentBoards?.find((x) => x.id === id);
  return !!b?.pathBlockId && openEditor2D(s, b.pathBlockId);
}

/** Klíč položky výběru profilu: `t:<šablona>` = šablona, jinak id profilu projektu. */
export const TEMPLATE_KEY = 't:';

/** Parametry profilu z položky výběru: šablona = `template` (profil založí týž příkaz), jinak `profileId`. */
export function profileParam(key: string): { profileId: Id } | { template: string } {
  return key.startsWith(TEMPLATE_KEY) ? { template: key.slice(TEMPLATE_KEY.length) } : { profileId: key };
}
