// Nabídka u čísla řídicí kóty bez vybraného dílce (navrh-atyp-nabytek-2 3.4): „Vyberte dílec, který se má
// posunout“ – volba dílec vybere a otevře políčko čísla (levý klik; Esc / klik mimo zavře).
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { pickBoard } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { chooseDimMove, type DimMove } from './dim-drive.ts';
import { insideWindow } from './menu-place.ts';
import type { DimLabel } from './front-overlay.ts';

export function DimMoveMenu(p: {
  s: Session;
  id: string;
  m: DimMove;
  onPick: (l: DimLabel) => void;
  done: () => void;
}) {
  const { m } = p;
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ x: m.label.x - 20, y: m.label.y + 12 });
  // Nabídka se vejde do okna (připomínka uživatele k náhledu A1 / 6): u pravého okraje doleva, dole nad číslo.
  useLayoutEffect(() => setAt(insideWindow(ref.current, m.label)), [m.label]);
  useEffect(() => {
    // Esc zavře jen nabídku (zachycení před klávesami editoru, které by vypnuly nástroj).
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      p.done();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [p.done]);
  return (
    <div
      class="cab-dim-move"
      role="menu"
      data-testid="cab-dim-move"
      ref={ref}
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
    >
      <p>Vyberte dílec, který se má posunout:</p>
      {m.boards.map((b) => (
        <button
          key={b.id}
          type="button"
          role="menuitem"
          data-testid={`cab-dim-move-${b.id}`}
          onClick={() => {
            if (!b.id.includes('#')) pickBoard(p.s, p.id, b.id);
            chooseDimMove(b.id);
            p.onPick(m.label);
          }}
        >
          {b.name}
        </button>
      ))}
      <button type="button" role="menuitem" onClick={p.done}>
        Zrušit
      </button>
    </div>
  );
}
