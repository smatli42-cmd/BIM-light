// Pruh pod hlavou typu: koho se změna dotkne a kopie jen pro vybrané (docs/maketa-editor-typu.md, pravidlo 6). Druhy
// bez značky a kusů (povrchy, materiály, popisky) si z dílů UseBar a CopyCard složí vlastní.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { Btn } from '../../field-picture/parts.tsx';
import { pieces } from './keys.ts';

/** Jak se kusy jmenují: „5 pasů“, „Vybrat pasy“, „Pasy vybrané“. */
export interface PieceWords {
  readonly count: (n: number) => string;
  readonly pick: string;
  readonly picked: string;
}

/** Typ, který drží kusy v modelu. */
export interface PieceUse {
  readonly mark: string;
  readonly count: number;
  /** Kdo typ drží kromě kusů v modelu („typ vikýře V1“). */
  readonly holders?: string;
  /** Kusy typu vybrané v modelu – ty přejdou na kopii. */
  readonly picked: number;
  /** Značka, kterou kopie dostane. */
  readonly copyMark: string;
  readonly words?: PieceWords;
  readonly onDelete: () => void;
  readonly onPick: () => void;
  /** Kopie: `assign` = přiřadit ji vybraným kusům. */
  readonly onCopy: (assign: boolean) => void;
}

/** Jedna volba karty kopie. */
export interface CopyChoice {
  readonly id: string;
  readonly testid: string;
  readonly title: string;
  readonly text: string;
  readonly disabled?: boolean;
}

function Choice({ c, on, onPick }: { c: CopyChoice; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      class="fp-rad"
      aria-checked={on}
      disabled={c.disabled}
      data-testid={c.testid}
      onClick={onPick}
    >
      <i />
      <span>{c.title}</span>
      <small>{c.text}</small>
    </button>
  );
}

/** Karta „Upravit jen kopii…“: vysvětlení, volby a tlačítka; vybraná je první možná volba. */
export function CopyCard(p: {
  title: string;
  text: ComponentChildren;
  choices: readonly CopyChoice[];
  /** Upřesnění pod volbami (komu kopii dát). */
  extra?: (choice: string) => ComponentChildren;
  create: string;
  close: () => void;
  onCopy: (choice: string) => void;
}) {
  const [picked, setPicked] = useState(() => p.choices.find((c) => !c.disabled)?.id ?? '');
  return (
    <>
      <h5>
        <Icon name="copy" size={16} />
        {p.title}
      </h5>
      <p>{p.text}</p>
      {p.choices.map((c) => (
        <Choice key={c.id} c={c} on={c.id === picked} onPick={() => setPicked(c.id)} />
      ))}
      {p.extra?.(picked)}
      <div class="ts-pop-row">
        <Btn testid="type-copy-cancel" onClick={p.close}>
          Zrušit
        </Btn>
        <Btn testid="type-copy-create" kind="main" onClick={() => (p.close(), p.onCopy(picked))}>
          {p.create}
        </Btn>
      </div>
    </>
  );
}

/** Tlačítko „Upravit jen kopii…“ s kartou. */
export const CopyButton = ({ card }: { card: (close: () => void) => ComponentChildren }) => (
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
    {card}
  </Popover>
);

/** Pruh: ikona, věta a tlačítka; `zero` = typ nikdo nepoužívá (šedý). */
export const UseBar = (p: { zero?: boolean; text: ComponentChildren; children?: ComponentChildren }) => (
  <div class={`ts-use${p.zero ? ' zero' : ''}`} data-testid="type-use">
    <Icon name="info" size={16} />
    <span>{p.text}</span>
    {p.children}
  </div>
);

export const DeleteUnused = ({ label, onDelete }: { label: string; onDelete: () => void }) => (
  <Btn testid="type-delete-unused" kind="danger" onClick={onDelete}>
    <Icon name="trash" size={15} />
    {label}
  </Btn>
);

function PieceCopy({ p, close }: { p: PieceUse; close: () => void }) {
  const rest = p.count - p.picked;
  const others = rest === 1 ? 'zbylý 1 zůstane' : `ostatní ${rest} ${rest < 5 ? 'zůstanou' : 'zůstane'}`;
  const stay = rest === 0 ? 'žádný nezůstane' : others;
  return (
    <CopyCard
      title={`Kopie typu ${p.mark}`}
      text={
        <>
          Typ {p.mark} má v projektu{' '}
          {[p.count ? (p.words?.count ?? pieces)(p.count) : '', p.holders].filter(Boolean).join(' a ')}.
          Úprava typu změní všechny. Kopie dostane značku <b>{p.copyMark}</b> a upravuješ jen ji.
        </>
      }
      choices={[
        {
          id: 'assign',
          testid: 'type-copy-assign',
          title: `Kopii přiřadit vybraným kusům (${p.picked})`,
          text: p.picked
            ? `kusy vybrané v modelu přejdou na ${p.copyMark}, ${stay} ${p.mark}`
            : `v modelu teď není vybraný žádný kus typu ${p.mark}`,
          disabled: !p.picked,
        },
        {
          id: 'only',
          testid: 'type-copy-only',
          title: 'Jen založit kopii',
          text: 'žádný kus se nezmění, typ přiřadíš později',
        },
      ]}
      create={`Vytvořit kopii ${p.copyMark}`}
      close={close}
      onCopy={(choice) => p.onCopy(choice === 'assign')}
    />
  );
}

export function UseStrip(p: PieceUse) {
  if (!p.count && !p.holders)
    return (
      <UseBar zero text="Typ zatím není v projektu použitý.">
        <DeleteUnused label="Smazat typ" onDelete={p.onDelete} />
      </UseBar>
    );
  const who = [p.count ? `${(p.words?.count ?? pieces)(p.count)} v projektu` : '', p.holders]
    .filter(Boolean)
    .join(' a ');
  return (
    <UseBar
      text={
        <>
          <b>{who}</b> – změna typu se projeví na {p.count + (p.holders ? 1 : 0) === 1 ? 'něm' : 'všech'}.
        </>
      }
    >
      {!!p.count && (
        <Btn testid="type-pick" title="Vybere v modelu všechny kusy tohoto typu" onClick={p.onPick}>
          {p.picked === p.count ? (p.words?.picked ?? 'Kusy vybrané') : (p.words?.pick ?? 'Vybrat kusy')}
        </Btn>
      )}
      <CopyButton card={(close) => <PieceCopy p={p} close={close} />} />
    </UseBar>
  );
}
