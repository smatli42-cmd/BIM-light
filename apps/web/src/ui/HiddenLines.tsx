// Skryté čáry výkresu (docs/STAV-skryt-caru.md): štítek v okně půdorysu, řezu a pohledu, že výkres skryté čáry má,
// a seznam s vrácením po jedné i všech najednou (štítek i info box nástroje). Vidět je i bez přepínače –
// projekt se skrytými čarami nesmí nic tajit.
import type { HiddenLineState, Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  hiddenLineLabel,
  hiddenLinesIn,
  showsHiddenLines,
  toggleHiddenLines,
  unhideLines,
} from '../session/hide-line.ts';
import type { Session } from '../session/session.ts';
import '../styles/hidden-lines.css';

const STATES: Record<HiddenLineState, string | null> = {
  hidden: null,
  shown: 'po změně se zase kreslí',
  absent: 'prvek ji teď nekreslí',
};

export function HiddenLinesList({ s, viewId }: { s: Session; viewId: Id }) {
  const rows = hiddenLinesIn(s, viewId);
  if (!rows.length) return <p class="muted">V tomto výkresu není skrytá žádná čára.</p>;
  return (
    <div class="hidden-lines-list" data-testid="hidden-lines-list">
      <ul>
        {rows.map((r) => (
          <li key={r.line.id} data-testid="hidden-line-item">
            <span>
              {hiddenLineLabel(s, r)}
              {STATES[r.state] && <em> ({STATES[r.state]})</em>}
            </span>
            <button
              class="btn"
              data-testid="hidden-line-back"
              onClick={() => unhideLines(s, viewId, [r.line.id])}
            >
              {r.state === 'shown' ? 'Zapomenout' : 'Vrátit'}
            </button>
          </li>
        ))}
      </ul>
      <button class="btn" data-testid="hidden-lines-back-all" onClick={() => unhideLines(s, viewId)}>
        Vrátit všechny
      </button>
    </div>
  );
}

export function HiddenLinesNotice({ s, viewId }: { s: Session; viewId: Id }) {
  const [open, setOpen] = useState(false);
  const rows = hiddenLinesIn(s, viewId);
  if (!rows.length) return null;
  const again = rows.filter((r) => r.state === 'shown').length;
  const on = showsHiddenLines(s, viewId);
  return (
    <div class="hidden-lines" data-testid="hidden-lines" onMouseDown={(e) => e.stopPropagation()}>
      <div class="hidden-lines-bar">
        <button
          data-testid="hidden-lines-count"
          aria-expanded={open}
          title="Čáry skryté jen v tomto výkresu. Klikněte pro seznam."
          onClick={() => setOpen(!open)}
        >
          Skryté čáry: {rows.length}
          {again > 0 && ` (${again} se po změně zase kreslí)`}
        </button>
        <button
          data-testid="hidden-lines-show"
          aria-pressed={on}
          title="Skryté čáry se ve výkresu ukážou čárkovaně; na list ani do PDF nejdou."
          onClick={() => toggleHiddenLines(s, viewId)}
        >
          {on ? 'Nezobrazovat' : 'Zobrazit'}
        </button>
      </div>
      {open && <HiddenLinesList s={s} viewId={viewId} />}
    </div>
  );
}
