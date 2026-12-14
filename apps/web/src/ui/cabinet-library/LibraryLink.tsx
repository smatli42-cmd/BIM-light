// Info box skříně: „Z knihovny: <název>“ a Aktualizovat z knihovny (docs/STAV-nabytek-knihovna.md SK 4–5,
// Rozhodl Code 7). Změna v knihovně sama nic nepřepíše; novější verzi info box jen ohlásí.
import type { Cabinet } from '@bim-light/core';
import { updateCabinetFromLibrary } from '../../session/cabinet-library.ts';
import type { Session } from '../../session/session.ts';
import { useCabinetLibrary } from './use-library.ts';

export function LibraryLink({ s, c }: { s: Session; c: Cabinet }) {
  const lib = useCabinetLibrary();
  const link = c.library;
  if (!link) return null;
  const e = lib.entries.get(link.itemId);
  const state = !lib.loaded
    ? ''
    : !e
      ? 'v knihovně už není'
      : e.version > link.version
        ? `v knihovně je novější verze ${e.version}`
        : 'stejná jako v knihovně';
  return (
    <div class="library-link" data-testid="cabinet-library-link">
      <p>
        Z knihovny: <strong>{e?.name ?? link.name}</strong>{' '}
        <span class={e && e.version > link.version ? 'bad' : 'muted'}>
          (verze {link.version}
          {state && ` – ${state}`})
        </span>
      </p>
      {e && (
        <button
          data-testid="cabinet-library-update"
          title="Nahradí skříň a její spotřebiče verzí z knihovny; poloha, natočení, výška a označení zůstanou"
          onClick={() => updateCabinetFromLibrary(s, c.id)}
        >
          Aktualizovat z knihovny
        </button>
      )}
    </div>
  );
}
