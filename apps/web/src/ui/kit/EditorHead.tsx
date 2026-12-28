// Záhlaví editoru (revize rozhraní R7 A, příručka vzhledu 8): jeden řádek 3,5 rem nad kresbou – vlevo ikona
// a název, vpravo nejvýš dvě akce a „Další ▾“. Zahodit / Hotovo jen u editoru, kde se úpravy potvrzují najednou
// (Editor 2D); editor, kde změna platí hned (skříň), Hotovo nemá. Stejné záhlaví mají editory v záložce okna
// (skříň, razítko, Editor 2D); editory v okně (Editor typů, značka předmětu, editor okna) mají kostru Dialog.
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Chevron } from './Chevron.tsx';
import { Button } from './Button.tsx';
import { Dropdown } from './Dropdown.tsx';
import { useTightHead } from './tight-head.ts';
import '../../styles/editor-head.css';

export interface EditorHeadProps {
  icon?: IconName;
  /** Prvek před názvem (tlačítko „← Sestava A05“ u kusu otevřeného ze sestavy). */
  lead?: ComponentChildren;
  title: ComponentChildren;
  titleTestid?: string | undefined;
  /** Krátký vedlejší text za názvem (šedě). */
  note?: ComponentChildren;
  /** Nejvýš dvě akce vpravo (před Další ▾). */
  actions?: ComponentChildren;
  /** Obsah nabídky „Další ▾“ (položky MenuItem); bez něj se tlačítko neukáže. */
  more?: (close: () => void) => ComponentChildren;
  moreTestid?: string;
  /** Zahodit (vrátí stav při otevření editoru). */
  onDiscard?: () => void;
  discardTestid?: string | undefined;
  /** Hotovo – hlavní tlačítko úplně vpravo. */
  onDone?: () => void;
  doneTestid?: string | undefined;
  onMouseDown?: () => void;
}

export function EditorHead(p: EditorHeadProps) {
  const head = useRef<HTMLDivElement>(null);
  useTightHead(head);
  return (
    <div class="edh" ref={head} data-testid="editor-head" onMouseDown={p.onMouseDown}>
      <span class="edh-title">
        {p.lead}
        {p.icon && <Icon name={p.icon} size={16} />}
        <strong data-testid={p.titleTestid} title={typeof p.title === 'string' ? p.title : undefined}>
          {p.title}
        </strong>
        {p.note && <span class="edh-note">{p.note}</span>}
      </span>
      <span class="edh-actions">
        {p.actions}
        {p.more && (
          <Dropdown
            button={
              <>
                Další
                <Chevron />
              </>
            }
            testid={p.moreTestid ?? 'editor-more'}
            class="btn btn-sm"
            right
          >
            {p.more}
          </Dropdown>
        )}
        {p.onDiscard && (
          <Button small testid={p.discardTestid} onClick={p.onDiscard}>
            Zahodit
          </Button>
        )}
        {p.onDone && (
          <Button small kind="primary" testid={p.doneTestid} onClick={p.onDone}>
            Hotovo
          </Button>
        )}
      </span>
    </div>
  );
}

/** Patička okenního editoru v rámečku R7: vpravo Hotovo, vlevo vedlejší akce. */
export function EditorFoot(p: { start?: ComponentChildren; onDone: () => void; doneTestid: string }) {
  return (
    <footer class="dlg-foot edh-foot">
      <div class="dlg-foot-start">{p.start}</div>
      <div class="dlg-foot-end">
        <Button kind="primary" testid={p.doneTestid} onClick={p.onDone}>
          Hotovo
        </Button>
      </div>
    </footer>
  );
}
