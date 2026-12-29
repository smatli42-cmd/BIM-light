// Klávesy otevřených oken (dialogů) patří oknu, i když v něm zrovna nic nemá fokus (čerstvě otevřené okno, prvek
// zmizel při překreslení) – výkres za oknem by jinak na Delete smazal vybrané prvky. Ctrl+Z / Ctrl+Y v oknech,
// jejichž změny jsou kroky historie, vrací model.
import { useEffect } from 'preact/hooks';
import { fieldKeepsKey } from '../../keys/field.ts';
import type { Session } from '../../session/session.ts';

/** Okno s výběrem stěn v půdorysu klávesy výkresu nechává; Editor typů si je hlídá sám (StrayKeys). */
const DIALOGS = '.dialog-back .dialog:not(.picking, .type-editor-dialog)';
/** Okna, ve kterých Ctrl+Z vrací změny modelu. */
const WITH_UNDO =
  '.ds-dialog, .dim-settings-dialog, .storey-settings, .pens-dialog, .organizer, .lib-dialog, .priorities-dialog';

const topDialog = () => [...document.querySelectorAll<HTMLElement>(DIALOGS)].at(-1);

/** Klávesu mimo okna předá otevřené kartě v okně, jinak oknu; výkres ji nedostane. */
function redirect(e: KeyboardEvent, dialog: HTMLElement): boolean {
  const inside = e.target !== dialog && e.target instanceof Element && e.target.closest('.dialog');
  const to = dialog.querySelector('.popover-panel') ?? dialog;
  if (inside || e.target === to) return false;
  e.stopImmediatePropagation();
  const { key, code, ctrlKey, shiftKey, altKey, metaKey } = e;
  const copy = { key, code, ctrlKey, shiftKey, altKey, metaKey, bubbles: true, cancelable: true };
  if (!to.dispatchEvent(new KeyboardEvent('keydown', copy))) e.preventDefault();
  return true;
}

function history(s: Session, e: KeyboardEvent, dialog: HTMLElement) {
  if (!dialog.matches(WITH_UNDO) || !(e.ctrlKey || e.metaKey) || fieldKeepsKey(e)) return;
  const k = e.key.toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (k === 'y' || e.shiftKey) s.redo();
  else s.undo();
}

export function useDialogs(s: Session) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl+S už vyřídil projekt.
      const dialog = e.defaultPrevented ? undefined : topDialog();
      if (dialog && !redirect(e, dialog)) history(s, e, dialog);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [s]);
}
