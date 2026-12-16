// Tvar dílce skříně z editoru (atyp A3b, přepínač a3b): Upravit obrys = blok obrysu (cabinet.editBoardOutline)
// a okno Editoru 2D nad ním (Hotovo spustí cabinet.applyBoardOutline); profil hrany a profilové dílce
// z knihovny profilů – šablona se nejdřív stane profilem projektu (profile.create). Model mění jen příkazy.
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

/** Id profilu z položky výběru; šablona vytvoří profil projektu (jeden krok Zpět navíc). */
export function profileFromPick(s: Session, key: string): Id | null {
  if (!key.startsWith(TEMPLATE_KEY)) return key || null;
  const template = key.slice(TEMPLATE_KEY.length);
  const have = Object.values(s.model.profiles).find((p) => p.source?.itemId === template);
  if (have) return have.id;
  const r = s.run('profile.create', { template });
  return r.ok ? (r.created[0] ?? null) : null;
}
