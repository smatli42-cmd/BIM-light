// Výběr pohledů výkresu obkladu (VO4, připomínka uživatele 2026-12-14; Revit Interior Elevation: smazání
// pohledu ze značky, Archicad: výběr stran): odebrat vybraný výřez z výkresu a vrátit skryté. Každá akce =
// jeden příkaz roomElevation.update › hidden = jeden krok Zpět. Model se nemění.
import { hiddenViewports } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Vybraný výřez výkresu `id` (klik za nadpis pohledu, do legendy nebo půdorysu), nebo null. */
export function selectedViewport(s: Session, id: string): string | null {
  const v = s.elevationEdit.viewport;
  return v && v.id === id ? v.key : null;
}

/** Zruší výběr výřezu a jeho nabídku. */
export function clearViewport(s: Session) {
  delete s.elevationEdit.viewport;
}

/** Odebere výřez `key` z výkresu `id`; true = povedlo se (poslední pohled odebrat nejde – hláška). */
export function hideViewport(s: Session, id: string, key: string): boolean {
  const e = s.model.roomElevations[id];
  if (!e) return false;
  clearViewport(s);
  const r = s.run('roomElevation.update', { roomElevationId: id, hidden: [...(e.hidden ?? []), key] });
  s.changed();
  return r.ok;
}

/** Vrátí skrytý výřez `key` (null = všechny) na výkres. */
export function showViewport(s: Session, id: string, key: string | null) {
  const e = s.model.roomElevations[id];
  if (!e?.hidden) return;
  const hidden = key === null ? [] : e.hidden.filter((k) => k !== key);
  s.run('roomElevation.update', { roomElevationId: id, hidden });
}

/** Skryté výřezy výkresu s popisem („Pohled B“, „Podlaha“…). */
export function hiddenOf(s: Session, id: string) {
  const e = s.model.roomElevations[id];
  return e ? hiddenViewports(s.model, e) : [];
}
