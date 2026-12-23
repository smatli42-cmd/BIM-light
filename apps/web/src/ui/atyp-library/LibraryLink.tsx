// Info box kopie z knihovny – karta stavu (maketa docs/maketa-moje-atypy.md bod 7, A5b-2): pět stavů z dotazu
// atypLibrary.linkState (shodná / novější / upraveno / obojí / v knihovně už není) a jejich tlačítka. Změna
// v knihovně sama nic nepřepíše (Rozhodl Code A5b-8).
import type { AtypLibraryLink, AtypLinkState, Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { atypLibraryState, saveToAtypLibrary } from '../../session/atyp-library.ts';
import { linkState, unlinkCopy, updateCopies } from '../../session/atyp-link.ts';
import type { Session } from '../../session/session.ts';
import { ChangesDialog } from './ChangesDialog.tsx';
import { useAtypLibrary } from './use-library.ts';

const TITLES: Record<AtypLinkState, string> = {
  ok: 'Shodná s knihovnou',
  newer: 'Knihovna má novější verzi',
  edited: 'Upraveno v projektu',
  both: 'Upraveno tady i v knihovně',
  gone: 'V knihovně už není',
};

interface Props {
  s: Session;
  id: Id;
  link: AtypLibraryLink | undefined;
}

function Buttons({
  s,
  id,
  state,
  link,
  lib,
  onDiff,
}: Omit<Props, 'link'> & { link: AtypLibraryLink; state: AtypLinkState; lib: number; onDiff: () => void }) {
  const name = link.name;
  const item = link.itemId;
  const b = (t: string, k: string, f: () => unknown) => (
    <button key={k} data-testid={`atyp-link-${k}`} onClick={() => void f()}>
      {t}
    </button>
  );
  const diff = b('Co se změní…', 'diff', onDiff);
  const update = (t: string, k: string) => b(t, k, () => updateCopies(s, [id], item));
  if (state === 'newer') return [diff, update(`Aktualizovat na v${lib}`, 'update')];
  if (state === 'edited')
    return [
      b(`Uložit jako v${lib + 1}`, 'save', () =>
        // Název položky drží knihovna (mohl se tam změnit), kopie nese starý.
        saveToAtypLibrary(s, id, {
          name: atypLibraryState().entries.get(item)?.name ?? name,
          replaceId: item,
        }),
      ),
      update('Vrátit podle knihovny', 'revert'),
    ];
  if (state === 'both')
    return [
      diff,
      b('Uložit jako novou položku', 'save-new', () => saveToAtypLibrary(s, id, { name, mode: 'new' })),
      update(`Přepsat podle v${lib}`, 'overwrite'),
    ];
  if (state === 'gone')
    return [
      b('Uložit znovu', 'resave', () => saveToAtypLibrary(s, id, { name })),
      b('Odpojit', 'unlink', () => unlinkCopy(s, id)),
    ];
  return [];
}

export function LibraryLink({ s, id, link }: Props) {
  const lib = useAtypLibrary();
  const [diff, setDiff] = useState(false);
  if (!link) return null;
  const info = lib.loaded ? linkState(s, id) : null;
  const state = info?.state ?? 'ok';
  const v = info?.libraryVersion ?? link.version;
  return (
    <div class={`library-link link-${state}`} data-testid="atyp-library-link" data-state={info ? state : ''}>
      <p>
        <strong>{TITLES[state]}</strong>
        <br />
        <span class="muted">
          {link.name} · ve výkresu v{link.version}
          {state !== 'gone' && v !== link.version && ` · v knihovně v${v}`}
        </span>
      </p>
      <div class="library-link-actions">
        <Buttons s={s} id={id} link={link} state={state} lib={v} onDiff={() => setDiff(true)} />
      </div>
      {diff && <ChangesDialog s={s} id={id} link={link} onClose={() => setDiff(false)} />}
    </div>
  );
}
