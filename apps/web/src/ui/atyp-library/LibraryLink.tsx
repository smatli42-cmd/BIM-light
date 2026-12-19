// Info box atypu a sestavy: „Z knihovny: název (verze N)“ a Aktualizovat z knihovny (A5b 5, 6; Rozhodl Code
// A5b-8). Změna v knihovně sama nic nepřepíše; novější nebo smazanou položku info box jen ohlásí.
import type { AtypLibraryLink, Id } from '@bim-light/core';
import { updateFromAtypLibrary } from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import { useAtypLibrary } from './use-library.ts';

export function LibraryLink({ s, id, link }: { s: Session; id: Id; link: AtypLibraryLink | undefined }) {
  const lib = useAtypLibrary();
  if (!link) return null;
  const e = lib.entries.get(link.itemId);
  const newer = !!e && e.version > link.version;
  const state = !lib.loaded
    ? ''
    : !e
      ? 'v knihovně už není'
      : newer
        ? `v knihovně je novější verze ${e.version}`
        : 'stejná jako v knihovně';
  return (
    <div class="library-link" data-testid="atyp-library-link">
      <p>
        Z knihovny: <strong>{e?.name ?? link.name}</strong>{' '}
        <span class={newer ? 'bad' : 'muted'}>
          (verze {link.version}
          {state && ` – ${state}`})
        </span>
      </p>
      {e && (
        <button
          data-testid="atyp-library-update"
          title="Nahradí kusy verzí z knihovny; poloha, natočení, podlaží, označení, stav a varianta zůstanou"
          onClick={() => updateFromAtypLibrary(s, id, link.itemId)}
        >
          Aktualizovat z knihovny
        </button>
      )}
    </div>
  );
}
