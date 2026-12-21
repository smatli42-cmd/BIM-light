// Uložit atyp… / Uložit sestavu… (A5b 1, 2, 5): atyp i se spotřebiči v přihrádkách, sestava i se společnými
// díly, deskou a spotřebiči do knihovny Moje atypy mimo projekt. Stejný název a druh se po potvrzení přepíše
// jako nová verze téže položky.
import type { AtypKind, AtypLibraryLink, Id } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import {
  atypLibraryState,
  ensureAtypLibrary,
  sameAtypEntry,
  saveToAtypLibrary,
} from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import { flag } from '../../flags.ts';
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

/** S přepínačem moje-atypy: jedno okno „Uložit do knihovny…“ (maketa Moje atypy bod 4). */
function SaveToLibraryButton({ s, id, link, suggest, testid = 'atyp-save' }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => void ensureAtypLibrary(), []);
  const own = link ? atypLibraryState().entries.get(link.itemId) : undefined;
  return (
    <>
      <button
        data-testid={testid}
        title="Uloží kus do knihovny Nábytek (mimo projekt)"
        onClick={() => setOpen(true)}
      >
        Uložit do knihovny…
      </button>
      {open && (
        <SaveToLibraryDialog s={s} id={id} suggest={own?.name ?? suggest} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

export function SaveAtypButton(p: Props) {
  return flag('moje-atypy') ? <SaveToLibraryButton {...p} /> : <OldSaveButton {...p} />;
}

function OldSaveButton({ s, id, kind, link, suggest, testid = 'atyp-save' }: Props) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => void ensureAtypLibrary(), []);
  const what = kind === 'assembly' ? 'sestavu' : 'atyp';
  const save = async (n: string) => {
    const old = sameAtypEntry(n, kind);
    if (
      old &&
      !window.confirm(
        `V Moje atypy už je „${old.name}“ (verze ${old.version}). Uložit jako verzi ${old.version + 1}?`,
      )
    )
      return;
    if (await saveToAtypLibrary(s, id, { name: n, replaceId: old?.id })) setName(null);
  };
  if (name === null)
    return (
      <button
        data-testid={testid}
        title={`Uloží ${what} do knihovny Moje atypy v programu (mimo projekt) – v jiném projektu ho vložíš z nabídky Nábytek › Moje atypy`}
        onClick={() => {
          const own = link ? atypLibraryState().entries.get(link.itemId) : undefined;
          setName(own?.name ?? suggest);
        }}
      >
        {kind === 'assembly' ? 'Uložit sestavu…' : 'Uložit atyp…'}
      </button>
    );
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && name.trim()) void save(name);
    if (e.key === 'Escape') setName(null);
  };
  return (
    <span class="save-type" data-testid="atyp-save-form">
      <input
        data-testid="atyp-save-name"
        value={name}
        placeholder="Název v Moje atypy"
        autoFocus
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={keys}
      />
      <button data-testid="atyp-save-ok" disabled={!name.trim()} onClick={() => void save(name)}>
        Uložit
      </button>
      <button onClick={() => setName(null)}>Zrušit</button>
    </span>
  );
}
