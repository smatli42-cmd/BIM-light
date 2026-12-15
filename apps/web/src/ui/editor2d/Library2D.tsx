// Knihovna 2D v panelu vpravo (ED2, příklad 1): seznam symbolů (bloků Editoru 2D) a Nový symbol, který
// blok založí a rovnou otevře okno Editoru 2D. Klik na Upravit / dvojklik na řádek otevře okno nad blokem.
import { BLOCK_PURPOSE_NAMES } from '@bim-light/core';
import { newSymbol, openEditor2D } from '../../session/editor2d.ts';
import type { Session } from '../../session/session.ts';

export function Library2D({ s }: { s: Session }) {
  const blocks = Object.values(s.model.blocks ?? {}).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const count = (id: string) =>
    Object.values(s.model.drafts).filter((d) => d.owner.kind === 'block' && d.owner.blockId === id).length;
  return (
    <div class="library2d" data-testid="library2d">
      <h3>Symboly</h3>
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
    </div>
  );
}
