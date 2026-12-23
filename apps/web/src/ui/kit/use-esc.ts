// Esc otevřené nabídky: zavře jen ji. Výkres ani okno pod ní klávesu nedostanou – jinak by Esc zároveň zrušil
// výběr nebo nástroj. Rozepsané pole v nabídce má přednost (první Esc vrátí jeho hodnotu).
import { useLayoutEffect } from 'preact/hooks';

const inText = (e: KeyboardEvent) =>
  e.target instanceof HTMLInputElement && !/^(checkbox|radio|button)$/.test(e.target.type);

/** Posluchač se věší hned při vykreslení: s odloženým efektem se Esc stisknuté těsně po otevření ztratilo. */
export function useEsc(open: boolean, close: () => void) {
  useLayoutEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent, text: boolean) => {
      if (e.key !== 'Escape' || inText(e) !== text) return;
      e.stopPropagation();
      close();
    };
    const early = (e: KeyboardEvent) => esc(e, false);
    const late = (e: KeyboardEvent) => esc(e, true);
    document.addEventListener('keydown', early, true);
    document.addEventListener('keydown', late);
    return () => {
      document.removeEventListener('keydown', early, true);
      document.removeEventListener('keydown', late);
    };
  }, [open]);
}
