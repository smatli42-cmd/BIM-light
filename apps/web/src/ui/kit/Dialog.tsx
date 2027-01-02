// Kostra okna (dialogu) ve třech velikostech (revize rozhraní R1, návrh 5.2): hlavička s názvem a ×,
// obsah, patička – vlevo vedlejší akce, vpravo Zrušit + hlavní tlačítko. Esc a klik mimo okno zavřou.
// Malé = potvrzení, střední = Organizátor, šablony, verze; velké = Nastavení zobrazení, Editor typů.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { IconButton } from '../icons/Icon.tsx';
import { enterConfirms, type EnterMode } from './enter-confirms.ts';

export type DialogSize = 'sm' | 'md' | 'lg';

interface DialogProps {
  title: string;
  testid: string;
  size?: DialogSize;
  /** Krátká poznámka vedle názvu (šedě). */
  note?: ComponentChildren;
  /** Další třída okna (rozměry obsahu konkrétního okna). */
  class?: string;
  closeTestid?: string;
  onClose: () => void;
  /** Esc nejdřív zruší něco uvnitř okna (výběr); true = vyřízeno, okno zůstane otevřené. */
  onEscape?: () => boolean;
  /** Vedlejší akce vlevo v patičce. */
  footStart?: ComponentChildren;
  /** Zrušit + hlavní tlačítko vpravo v patičce. */
  footEnd?: ComponentChildren;
  /** Klik mimo okno ho nezavře (rozpracovaný formulář). */
  modal?: boolean;
  /** Enter stiskne hlavní tlačítko patičky. */
  enter?: EnterMode | undefined;
  children: ComponentChildren;
}

/** Patička: vedlejší akce vlevo, Zrušit + hlavní vpravo. */
function Foot(p: { start?: ComponentChildren; end?: ComponentChildren }) {
  return (
    <footer class="dlg-foot">
      <div class="dlg-foot-start">{p.start}</div>
      <div class="dlg-foot-end">{p.end}</div>
    </footer>
  );
}

export function Dialog(p: DialogProps) {
  const size = p.size ?? 'md';
  const foot = p.footStart || p.footEnd;
  const box = useRef<HTMLDivElement>(null);
  // Po otevření dostane okno fokus (není-li už uvnitř, např. v poli), aby Esc zavřel hned.
  useEffect(() => {
    if (box.current && !box.current.contains(document.activeElement)) box.current.focus();
  }, []);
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
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label={p.title}
        data-testid={p.testid}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape' && !p.onEscape?.()) p.onClose();
          if (p.enter) enterConfirms(e, p.enter);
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
        {foot && <Foot start={p.footStart} end={p.footEnd} />}
      </div>
    </div>
  );
}
