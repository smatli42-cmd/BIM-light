// Hlava typu nad náhledem: značka, název, Duplikovat, ⋯ a pruh „kolik kusů se změní“ s kopií jen pro vybrané
// kusy (docs/maketa-editor-typu.md, pravidlo 6).
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { Btn } from '../../field-picture/parts.tsx';
import { TextField } from './inputs.tsx';
import { pieces } from './keys.ts';

export interface HeadProps {
  readonly mark: string;
  readonly name: string;
  readonly count: number;
  /** Kdo typ drží kromě kusů v modelu („typ vikýře V1“). */
  readonly holders?: string;
  /** Kusy typu vybrané v modelu – ty přejdou na kopii. */
  readonly picked: number;
  /** Značka, kterou kopie dostane. */
  readonly copyMark: string;
  readonly onMark: (v: string) => void;
  readonly onName: (v: string) => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
  readonly onPick: () => void;
  /** Kopie: `assign` = přiřadit ji vybraným kusům. */
  readonly onCopy: (assign: boolean) => void;
  /** Vlastní obsah nabídky ⋯ (náhrada při mazání, vyčištění); bez něj jen Smazat typ. */
  readonly more?: (close: () => void) => ComponentChildren;
}

function Choice(p: {
  on: boolean;
  disabled?: boolean;
  testid: string;
  title: string;
  text: string;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      class="fp-rad"
      aria-checked={p.on}
      disabled={p.disabled}
      data-testid={p.testid}
      onClick={p.onPick}
    >
      <i />
      <span>{p.title}</span>
      <small>{p.text}</small>
    </button>
  );
}

function CopyCard({ p, close }: { p: HeadProps; close: () => void }) {
  const [assign, setAssign] = useState(p.picked > 0);
  const rest = p.count - p.picked;
  const others = rest === 1 ? 'zbylý 1 zůstane' : `ostatní ${rest} ${rest < 5 ? 'zůstanou' : 'zůstane'}`;
  const stay = rest === 0 ? 'žádný nezůstane' : others;
  return (
    <>
      <h5>
        <Icon name="copy" size={16} />
        Kopie typu {p.mark}
      </h5>
      <p>
        Typ {p.mark} má v projektu {[p.count ? pieces(p.count) : '', p.holders].filter(Boolean).join(' a ')}.
        Úprava typu změní všechny. Kopie dostane značku <b>{p.copyMark}</b> a upravuješ jen ji.
      </p>
      <Choice
        on={assign}
        disabled={!p.picked}
        testid="type-copy-assign"
        title={`Kopii přiřadit vybraným kusům (${p.picked})`}
        text={
          p.picked
            ? `kusy vybrané v modelu přejdou na ${p.copyMark}, ${stay} ${p.mark}`
            : `v modelu teď není vybraný žádný kus typu ${p.mark}`
        }
        onPick={() => setAssign(true)}
      />
      <Choice
        on={!assign}
        testid="type-copy-only"
        title="Jen založit kopii"
        text="žádný kus se nezmění, typ přiřadíš později"
        onPick={() => setAssign(false)}
      />
      <div class="ts-pop-row">
        <Btn testid="type-copy-cancel" onClick={close}>
          Zrušit
        </Btn>
        <Btn testid="type-copy-create" kind="main" onClick={() => (close(), p.onCopy(assign))}>
          Vytvořit kopii {p.copyMark}
        </Btn>
      </div>
    </>
  );
}

function UseStrip(p: HeadProps) {
  if (!p.count && !p.holders)
    return (
      <div class="ts-use zero" data-testid="type-use">
        <Icon name="info" size={16} />
        <span>Typ zatím není v projektu použitý.</span>
        <Btn testid="type-delete-unused" kind="danger" onClick={p.onDelete}>
          <Icon name="trash" size={15} />
          Smazat typ
        </Btn>
      </div>
    );
  return (
    <div class="ts-use" data-testid="type-use">
      <Icon name="info" size={16} />
      <span>
        <b>{[p.count ? `${pieces(p.count)} v projektu` : '', p.holders].filter(Boolean).join(' a ')}</b> –
        změna typu se projeví na {p.count + (p.holders ? 1 : 0) === 1 ? 'něm' : 'všech'}.
      </span>
      {!!p.count && (
        <Btn testid="type-pick" title="Vybere v modelu všechny kusy tohoto typu" onClick={p.onPick}>
          {p.picked === p.count ? 'Kusy vybrané' : 'Vybrat kusy'}
        </Btn>
      )}
      <Popover
        class="fp-btn ts-copy-btn"
        testid="type-copy"
        card
        right
        panelClass="ts-pop ts-copy"
        button={
          <>
            <Icon name="copy" size={15} />
            Upravit jen kopii…
          </>
        }
      >
        {(close) => <CopyCard p={p} close={close} />}
      </Popover>
    </div>
  );
}

export function ShellHead(p: HeadProps) {
  return (
    <>
      <div class="ts-head">
        <TextField testid="type-mark" class="ts-mark" label="Značka typu" value={p.mark} onSet={p.onMark} />
        <TextField testid="type-name" class="ts-name" label="Název typu" value={p.name} onSet={p.onName} />
        <Btn testid="window-type-duplicate" title="Kopie typu, žádný kus se nezmění" onClick={p.onDuplicate}>
          <Icon name="copy" size={15} />
          Duplikovat
        </Btn>
        <Popover class="fp-more" testid="type-more" right title="Další" button="⋯">
          {(close) =>
            p.more?.(close) ?? (
              <button
                type="button"
                class="menu-item"
                role="menuitem"
                data-testid="type-delete"
                disabled={p.count > 0}
                title={p.count ? `Typ má v projektu ${pieces(p.count)} – nejdřív jim přiřaď jiný typ` : ''}
                onClick={() => (close(), p.onDelete())}
              >
                <Icon name="trash" size={16} />
                <span>
                  Smazat typ
                  {p.count > 0 && <small>nejde: {pieces(p.count)} v projektu</small>}
                </span>
              </button>
            )
          }
        </Popover>
      </div>
      <UseStrip {...p} />
    </>
  );
}
