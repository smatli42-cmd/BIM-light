// Lišta seznamu dílců v editoru skříně (připomínka uživatele 2026-12-11 / 7): sbalená = jeden tenký řádek
// s názvem a počtem dílců, rozbalená = tabulka s výškou, kterou jde táhnout za spodní okraj.
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { PartsTable } from '../cabinet/CabinetParts.tsx';

/** `onClose` = seznam otevřený z nabídky (R7): začíná rozbalený a sbalením zmizí. */
export function PartsBar({ s, c, onClose }: { s: Session; c: Cabinet; onClose?: () => void }) {
  const [open, setOpen] = useState(!!onClose);
  return (
    <div class={`cab-editor-parts${open ? ' open' : ''}`} data-testid="cab-editor-parts">
      <button
        class="cab-parts-bar"
        data-testid="cab-parts-toggle"
        aria-expanded={open}
        title={open ? 'Sbalit seznam dílců' : 'Rozbalit seznam dílců'}
        onClick={onClose ?? (() => setOpen(!open))}
      >
        {open ? '▾' : '▸'} Seznam dílců · {c.boards.length} dílců
      </button>
      {open && (
        <div class="cab-parts-body" title="Výšku seznamu změníš tahem za pravý dolní roh">
          <PartsTable s={s} c={c} />
        </div>
      )}
    </div>
  );
}
