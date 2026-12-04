// Hláška „Nevykresleno“ v okně půdorysu a řezu (revize 34-1): vadný prvek kresbu nezruší, jen se přeskočí –
// tady se uživatel dozví, že na výkrese něco chybí, proč, a může prvek vybrat (a opravit nebo smazat).
import type { Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../session/session.ts';
import { countLabel, pickSkipped, skippedRows } from './skipped-notice.ts';
import '../styles/skipped-notice.css';

export function SkippedNotice(p: { s: Session; target: 'view' | 'section'; id: Id }) {
  const [open, setOpen] = useState(false);
  const rows = skippedRows(p.s, p.target, p.id);
  if (!rows.length) return null;
  return (
    <div class="skipped-notice" data-testid="skipped-notice" onMouseDown={(e) => e.stopPropagation()}>
      <button
        class="skipped-toggle"
        data-testid="skipped-toggle"
        title="Tyto prvky se nepodařilo nakreslit; zbytek výkresu je v pořádku. Klikni pro seznam."
        onClick={() => setOpen(!open)}
      >
        Nevykresleno: {countLabel(rows.length)}
      </button>
      {open && (
        <ul data-testid="skipped-list">
          {rows.map((r, i) => (
            <li key={r.id ?? `druh-${i}`} data-testid="skipped-item">
              <span>
                <b>{r.what}</b> – {r.reason}
              </span>
              {r.pickKey && (
                <button data-testid="skipped-pick" onClick={() => pickSkipped(p.s, r)}>
                  Vybrat
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
