// Nabídka u čísla řídicí kóty bez vybraného dílce (navrh-atyp-nabytek-2 3.4): „Vyberte dílec, který se má
// posunout“ – volba dílec vybere a otevře políčko čísla (levý klik; Esc / klik mimo zavře).
import { useEffect } from 'preact/hooks';
import { pickBoard } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { DimMove } from './dim-drive.ts';
import type { DimLabel } from './front-overlay.ts';

export function DimMoveMenu(p: {
  s: Session;
  id: string;
  m: DimMove;
  onPick: (l: DimLabel) => void;
  done: () => void;
}) {
  const { m } = p;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && p.done();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [p.done]);
  return (
    <div
      class="cab-dim-move"
      role="menu"
      data-testid="cab-dim-move"
      style={{ left: `${m.label.x - 20}px`, top: `${m.label.y + 12}px` }}
    >
      <p>Vyberte dílec, který se má posunout:</p>
      {m.boards.map((b) => (
        <button
          key={b.id}
          type="button"
          role="menuitem"
          data-testid={`cab-dim-move-${b.id}`}
          onClick={() => {
            pickBoard(p.s, p.id, b.id);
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
