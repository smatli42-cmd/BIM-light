// Rámeček dočasného skrytí / izolace v okně (jako tyrkysový rámeček Revitu „Dočasné skrytí / izolace“):
// je vidět, že okno neukazuje vše, a jedním klikem se vše vrátí (Alt+R).
import type { Id, TempVisibility } from '@bim-light/core';
import { resetTemporary, temporaryLabel } from '../session/temporary.ts';
import type { Session } from '../session/session.ts';
import '../styles/temp-frame.css';

export function TempFrame(p: { s: Session; viewId: Id; temp: TempVisibility | null | undefined }) {
  const { s, viewId } = p;
  const label = temporaryLabel(p.temp ?? null);
  if (!label) return null;
  return (
    <div class="temp-frame" data-testid="temp-frame">
      <span class="temp-frame-label">
        {label}
        <button
          data-testid="temp-reset"
          title="Zobrazit vše – zrušit dočasné skrytí a izolaci (Alt+R)"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => resetTemporary(s, viewId)}
        >
          Zobrazit vše
        </button>
      </span>
    </div>
  );
}
