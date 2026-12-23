// Hlava typu nad náhledem: značka, název, Duplikovat, ⋯ a pod ní pruh, koho se změna dotkne
// (docs/maketa-editor-typu.md, pravidlo 6). Druhy bez značky mají jen název (maketa ostatních prvků, oddíl 4 bod 6).
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { Btn } from '../../field-picture/parts.tsx';
import { TextField } from './inputs.tsx';
import { pieces } from './keys.ts';
import { UseStrip, type PieceUse } from './UseStrip.tsx';

interface HeadRow {
  readonly name: string;
  readonly onName: (v: string) => void;
  readonly onDuplicate: () => void;
}

/** Typ s kusy a značkou. */
export interface PieceHead extends HeadRow, PieceUse {
  readonly onMark: (v: string) => void;
  /** Vlastní obsah nabídky ⋯ (náhrada při mazání, vyčištění); bez něj jen Smazat typ. */
  readonly more?: (close: () => void) => ComponentChildren;
}

/** Druh bez značky (povrchy, materiály, popisky): vlastní pruh a nabídka. */
export interface PlainHead extends HeadRow {
  readonly strip: ComponentChildren;
  readonly more: (close: () => void) => ComponentChildren;
  /** Právě založený typ: název se vybere k přepsání a funkce to odškrtne. */
  readonly fresh?: (() => void) | undefined;
}

export type HeadProps = PieceHead | PlainHead;

const DeletePiece = ({ p, close }: { p: PieceHead; close: () => void }) => (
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
);

export function ShellHead({ p }: { p: HeadProps }) {
  const own = 'strip' in p;
  const row = useRef<HTMLDivElement>(null);
  const fresh = own ? p.fresh : undefined;
  useLayoutEffect(() => {
    if (!fresh) return;
    const name = row.current?.querySelector<HTMLInputElement>('.ts-name');
    name?.focus();
    name?.select();
    fresh();
  }, []);
  return (
    <>
      <div class="ts-head" ref={row}>
        {!own && (
          <TextField testid="type-mark" class="ts-mark" label="Značka typu" value={p.mark} onSet={p.onMark} />
        )}
        <TextField testid="type-name" class="ts-name" label="Název typu" value={p.name} onSet={p.onName} />
        <Btn testid="window-type-duplicate" title="Kopie typu, žádný kus se nezmění" onClick={p.onDuplicate}>
          <Icon name="copy" size={15} />
          Duplikovat
        </Btn>
        <Popover class="fp-more" testid="type-more" right title="Další" button="⋯">
          {(close) => (own ? p.more(close) : (p.more?.(close) ?? <DeletePiece p={p} close={close} />))}
        </Popover>
      </div>
      {own ? p.strip : <UseStrip {...p} />}
    </>
  );
}
