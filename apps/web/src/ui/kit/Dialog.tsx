// Kostra okna (dialogu) ve třech velikostech (revize rozhraní R1, návrh 5.2): hlavička s názvem a ×,
// obsah, patička – vlevo vedlejší akce, vpravo Zrušit + hlavní tlačítko. Esc a klik mimo okno zavřou.
// Malé = potvrzení, střední = Organizátor, šablony, verze; velké = Nastavení zobrazení, Editor typů.
import type { ComponentChildren } from 'preact';
import { IconButton } from '../icons/Icon.tsx';

export type DialogSize = 'sm' | 'md' | 'lg';

export function Dialog(p: {
  title: string;
  testid: string;
  size?: DialogSize;
  /** Krátká poznámka vedle názvu (šedě). */
  note?: ComponentChildren;
  /** Další třída okna (rozměry obsahu konkrétního okna). */
  class?: string;
  closeTestid?: string;
  onClose: () => void;
  /** Vedlejší akce vlevo v patičce. */
  footStart?: ComponentChildren;
  /** Zrušit + hlavní tlačítko vpravo v patičce. */
  footEnd?: ComponentChildren;
  /** Klik mimo okno ho nezavře (rozpracovaný formulář). */
  modal?: boolean;
  children: ComponentChildren;
}) {
  const size = p.size ?? 'md';
  const foot = p.footStart || p.footEnd;
  return (
    <div
      class="dialog-back"
      onMouseDown={(e) => {
        if (p.modal) e.stopPropagation();
        else if (e.target === e.currentTarget) p.onClose();
      }}
    >
      <div
        class={`dialog dlg dlg-${size} panel${p.class ? ` ${p.class}` : ''}`}
        role="dialog"
        aria-label={p.title}
        data-testid={p.testid}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') p.onClose();
        }}
      >
        <header class="dlg-head">
          <strong class="dlg-title">{p.title}</strong>
          {p.note && <span class="dlg-note">{p.note}</span>}
          <span class="dlg-close">
            <IconButton icon="close" label="Zavřít" testid={p.closeTestid} onClick={p.onClose} />
          </span>
        </header>
        <div class="dlg-body">{p.children}</div>
        {foot && (
          <footer class="dlg-foot">
            <div class="dlg-foot-start">{p.footStart}</div>
            <div class="dlg-foot-end">{p.footEnd}</div>
          </footer>
        )}
      </div>
    </div>
  );
}
