// Upozornění v okně výkresu: kresba přesahuje rámeček nebo zajela pod razítko (zkouška novinek 2027-01-02). Platí po
// jakékoli změně (otočení, tah, měřítko, papír, nový pohled), protože se čte z modelu; samo se nic neposune.
import { drawingRect, intoFrame, overflowNotes, sheetOverflow, type Id, type Sheet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import '../../styles/overflow-notice.css';

/** Otisk polohy: zavřené upozornění se vrátí, jakmile se kresba, její velikost nebo papír změní. */
function stamp(s: Session, sh: Sheet, id: Id): string {
  const d = sh.drawings.find((x) => x.id === id);
  const r = d && drawingRect(s.model, d);
  const at = r ? [r.x, r.y, r.w, r.h].map((v) => v.toFixed(1)).join() : '';
  return [id, at, JSON.stringify(sh.format), sh.titleBlockId].join('|');
}

export function OverflowNotice({ s, sh }: { s: Session; sh: Sheet }) {
  const [closed, setClosed] = useState<readonly string[]>([]);
  const rows = sheetOverflow(s.model, sh.id)
    .map(({ drawingId }) => ({ drawingId, key: stamp(s, sh, drawingId) }))
    .filter((r) => !closed.includes(r.key));
  if (!rows.length) return null;
  return (
    <ul class="overflow-notice" role="status" data-testid="overflow-notice">
      {rows.map(({ drawingId, key }) => {
        const to = intoFrame(s.model, sh.id, drawingId);
        const why = to && 'why' in to ? to.why : null;
        return (
          <li key={drawingId} data-testid="overflow-row">
            <span>{why ?? overflowNotes(s.model, sh.id, drawingId).join(' ')}</span>
            {to && !why && (
              <button
                class="overflow-move"
                data-testid="overflow-move"
                title="Posune kresbu nejkratší cestou do rámečku a mimo razítko; Ctrl+Z ji vrátí"
                onClick={() => s.run('sheet.moveIntoFrame', { sheetId: sh.id, drawingId })}
              >
                Posunout do rámečku
              </button>
            )}
            <button
              class="overflow-close"
              data-testid="overflow-close"
              title="Nechat kresbu, kde je"
              aria-label="Zavřít upozornění"
              onClick={() => setClosed([...closed, key])}
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );
}
