// Klávesy okna, když fokus ztratil prvek, který ho měl (kóta po Enter, karta po „Vytvořit kopii“, dlaždice šablony):
// událost pak míří na stránku a dostal by ji půdorys za oknem – Delete by smazal prvky vybrané v modelu.
import { useEffect } from 'preact/hooks';

const DIALOG = '.type-editor-dialog';

/** Klávesu mimo okna předá otevřené kartě v okně, jinak oknu; půdorys ji nedostane. */
export function StrayKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dialog = document.querySelector(DIALOG);
      // Klik na prázdné místo karty dá fokus celému oknu: i tehdy patří Esc nejdřív kartě.
      const inside = e.target !== dialog && e.target instanceof Element && e.target.closest('.dialog');
      const to = dialog?.querySelector('.popover-panel') ?? dialog;
      if (!to || inside || e.target === to) return;
      e.stopImmediatePropagation();
      const { key, code, ctrlKey, shiftKey, altKey, metaKey } = e;
      const copy = { key, code, ctrlKey, shiftKey, altKey, metaKey, bubbles: true, cancelable: true };
      if (!to.dispatchEvent(new KeyboardEvent('keydown', copy))) e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return null;
}
