// Klávesy dočasného skrytí pro celé okno aplikace (Alt+H skrýt, Alt+I izolovat, Alt+R zobrazit vše): platí
// v okně, ve kterém se pracuje (3D, řez, půdorys). Zachytí se dřív než klávesy nástrojů oken (fáze capture).
import { useEffect } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { temporaryKey } from '../session/temporary.ts';

const isField = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;

export function useTemporaryKeys(s: Session) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isField(e.target) || !temporaryKey(s, e.key, e.altKey, e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [s]);
}
