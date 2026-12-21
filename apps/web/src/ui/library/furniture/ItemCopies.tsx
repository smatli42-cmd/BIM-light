// Panel Položka – kopie ve výkresu (maketa docs/maketa-moje-atypy.md body 5 a 7, A5b-2): „Ve výkresu N×“,
// „Starší verze“ (kopie se starší verzí než knihovna, Aktualizovat všechny) a „Vybrat ve výkresu“.
// Knihovna drží jen poslední verzi položky (Rozhodl Code A5b-2 1) – starší verze žijí jen jako kopie ve výkresu.
import type { AtypCopy, AtypEntry } from '@bim-light/core';
import { linkCopies, selectCopies, updateCopies } from '../../../session/atyp-link.ts';
import type { Session } from '../../../session/session.ts';

export const olderCopies = (copies: readonly AtypCopy[], e: AtypEntry) =>
  copies.filter((c) => c.version < e.version);

/** Odznak dlaždice: „ve výkresu 2× · 1 starší kopie“. */
export function usageBadge(copies: readonly AtypCopy[], e: AtypEntry): string {
  if (!copies.length) return '';
  const old = olderCopies(copies, e).length;
  return `ve výkresu ${copies.length}×${old ? ` · ${old} starší kopie` : ''}`;
}

export function ItemCopies({ s, e }: { s: Session; e: AtypEntry }) {
  const copies = linkCopies(s, e.id);
  const old = olderCopies(copies, e);
  return (
    <div class="lib-item-copies">
      <p data-testid="lib-item-used">Ve výkresu {copies.length}×</p>
      {old.length > 0 && (
        <div data-testid="lib-item-older">
          <strong>Starší verze</strong>
          <ul>
            {old.map((c) => (
              <li key={c.id}>
                {c.mark || 'bez označení'} – v{c.version}
                {c.edited && ' (upraveno)'}
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="btn"
            data-testid="lib-item-update-old"
            onClick={() =>
              updateCopies(
                s,
                old.map((c) => c.id),
                e.id,
              )
            }
          >
            Aktualizovat na v{e.version}
          </button>
        </div>
      )}
      {copies.length > 0 && (
        <button type="button" class="btn" data-testid="lib-item-select" onClick={() => selectCopies(s, e.id)}>
          Vybrat ve výkresu
        </button>
      )}
    </div>
  );
}
