// Uložit do knihovny… (A5b-1; dřív Uložit atyp… / Uložit sestavu…, A5b 1, 2, 5): atyp i se spotřebiči v přihrádkách, sestava i se společnými
// díly, deskou a spotřebiči do knihovny Moje atypy mimo projekt. Stejný název a druh se po potvrzení přepíše
// jako nová verze téže položky.
import type { AtypKind, AtypLibraryLink, Id } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { atypLibraryState, ensureAtypLibrary } from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { SaveToLibraryDialog } from './SaveToLibraryDialog.tsx';

interface Props {
  s: Session;
  id: Id;
  kind: AtypKind;
  link: AtypLibraryLink | undefined;
  /** Návrh názvu (označení a název prvku). */
  suggest: string;
  /** data-testid tlačítka (info box / editor). */
  testid?: string;
}

/** Jedno okno „Uložit do knihovny…“ (maketa Moje atypy bod 4). */
function SaveToLibraryButton({ s, id, link, suggest, testid = 'atyp-save' }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => void ensureAtypLibrary(), []);
  const own = link ? atypLibraryState().entries.get(link.itemId) : undefined;
  return (
    <>
      <button
        type="button"
        class="btn"
        data-testid={testid}
        title="Uložit do knihovny: kus uloží do knihovny Nábytek (mimo projekt)"
        onClick={() => setOpen(true)}
      >
        {/* Ikona jen v úzkém záhlaví editoru, kde text ustoupí názvu pohledu (editor-head.css). */}
        <span class="edh-tight-icon">
          <Icon name="contents" size={16} />
        </span>
        <span class="edh-label">Uložit do knihovny…</span>
      </button>
      {open && (
        <SaveToLibraryDialog s={s} id={id} suggest={own?.name ?? suggest} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

export function SaveAtypButton(p: Props) {
  return <SaveToLibraryButton {...p} />;
}
