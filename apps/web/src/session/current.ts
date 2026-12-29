// Právě otevřené sezení (nastavuje ho app/boot.ts). Hláška o něčem, co doběhlo až po odchodu z projektu, patří do
// něj – na sezení, ze kterého uživatel odešel, by ji nikdo neviděl.
import type { Session } from './session.ts';

let current: Session | null = null;

export const setCurrentSession = (s: Session) => void (current = s);

/** Sezení s projektem je pořád to otevřené. */
export const isOpenSession = (s: Session) => !current || current === s;

/** Chyba uložení projektu `name`; po odchodu z něj se ukáže v otevřeném projektu a řekne, kde práce je. */
export function toastSaveError(s: Session, name: string, text: string) {
  if (isOpenSession(s)) return s.toast(text, 'bad');
  current?.toast(
    `Projekt ${name} se do souboru neuložil: ${text}. Práce je v prohlížeči (Soubor › Poslední projekty).`,
    'bad',
  );
}
