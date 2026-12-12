// Okno Nastavení kót (kótovací styl): otevření, zavření a styl, který okno upravuje. Od kóty v pohledu či řezu
// se otevře styl toho pohledu, ne styl půdorysu (připomínka uživatele 2026-12-12: „neprisel jsem na to kde se
// meni kotovaci styl u kot nabytku“; Revit: vybraná kóta › Upravit typ).
import type { Session } from './session.ts';

/** Otevřené okno a řez / pohled, jehož styl upravuje (null = aktivní pohled půdorysu). */
const opened = new WeakMap<Session, string | null>();

export function openDimensionSettings(s: Session, sectionId: string | null = null) {
  opened.set(s, sectionId);
  s.changed();
}

export function closeDimensionSettings(s: Session) {
  opened.delete(s);
  s.changed();
}

/** undefined = okno zavřené; null = aktivní pohled půdorysu; jinak id řezu / pohledu. */
export const dimensionSettingsSection = (s: Session): string | null | undefined => opened.get(s);
