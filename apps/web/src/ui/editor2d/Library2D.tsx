// Knihovna 2D v panelu vpravo (ED2, příklad 1; ED5 záložka Profily): seznam symbolů (bloků
// Editoru 2D) a Nový symbol, který blok založí a rovnou otevře okno Editoru 2D. Klik na Upravit / dvojklik na
// řádek otevře okno nad blokem. Bloky profilů patří do záložky Profily, obrysy dílců do editoru skříně (A3b).
import { BLOCK_PURPOSE_NAMES } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { newSymbol, openEditor2D } from '../../session/editor2d.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { ProfileLibrary } from './ProfileLibrary.tsx';

/** Pracovní kresby (profil, obrys dílce, dráha lišty, značka typu předmětu) se v knihovně nevypisují. */
export const WORK_PURPOSES = new Set(['profile', 'boardOutline', 'profilePath', 'itemSymbol']);

function Symbols({ s }: { s: Session }) {
  const blocks = Object.values(s.model.blocks ?? {})
    .filter((b) => !WORK_PURPOSES.has(b.purpose))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const count = (id: string) =>
    Object.values(s.model.drafts).filter((d) => d.owner.kind === 'block' && d.owner.blockId === id).length;
  return (
    <>
      <button class="primary" data-testid="library2d-new" onClick={() => newSymbol(s)}>
        Nový symbol
      </button>
      {!blocks.length && <p class="muted">Zatím žádný symbol. Nakresli ho v okně Editoru 2D.</p>}
      <ul class="plain-list">
        {blocks.map((b) => (
          <li key={b.id} data-testid={`library2d-item-${b.id}`} onDblClick={() => openEditor2D(s, b.id)}>
            <span>{b.name}</span>{' '}
            <span class="muted">
              {BLOCK_PURPOSE_NAMES[b.purpose]} · {count(b.id)} položek
            </span>{' '}
            <button data-testid={`library2d-edit-${b.id}`} onClick={() => openEditor2D(s, b.id)}>
              Upravit
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Library2D({ s }: { s: Session }) {
  const [tab, setTab] = useState<'symbols' | 'profiles'>('symbols');
  return (
    <div class="library2d" data-testid="library2d">
      <div class="library2d-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'symbols'} onClick={() => setTab('symbols')}>
          Symboly
        </button>
        <button
          role="tab"
          data-testid="library2d-tab-profiles"
          aria-selected={tab === 'profiles'}
          onClick={() => setTab('profiles')}
        >
          <Icon name="cad-profile" size={16} /> Profily
        </button>
      </div>
      {tab === 'profiles' ? <ProfileLibrary s={s} /> : <Symbols s={s} />}
    </div>
  );
}
