// Seznam dílců v editoru skříně (připomínka uživatele 2026-12-11 / 7): tabulka pod kresbou s výškou, kterou jde
// táhnout za spodní okraj; otevírá ji nabídka Další ▾.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { plural } from '../content-list/types.ts';
import { PartsTable } from '../cabinet/CabinetParts.tsx';

/** Seznam otevřený z nabídky Další ▾; tlačítko v záhlaví ho zase schová. */
export function PartsBar({ s, c, onClose }: { s: Session; c: Cabinet; onClose: () => void }) {
  return (
    <div class="cab-editor-parts open" data-testid="cab-editor-parts">
      <button
        class="cab-parts-bar"
        data-testid="cab-parts-toggle"
        aria-expanded
        title="Zavřít seznam dílců"
        onClick={onClose}
      >
        ▾ Seznam dílců · {plural(c.boards.length, 'dílec', 'dílce', 'dílců')}
      </button>
      <div class="cab-parts-body" title="Výšku seznamu změníš tahem za pravý dolní roh">
        <PartsTable s={s} c={c} />
      </div>
    </div>
  );
}
