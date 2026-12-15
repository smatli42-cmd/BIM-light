// Přepínače F-kláves ve stavové liště (ED2, pokyn uživatele 2026-12-15): na první pohled je vidět, co je
// zapnuté – úchop objektů F3, zobrazení rastru F7, ortho F8, krok rastru F9, polární úhly F10, vodítka F11.
// Jeden seznam (session/fkeys.ts) pro spodní lištu programu i okno Editoru 2D.
import { FKEYS } from '../../session/fkeys.ts';
import type { Session } from '../../session/session.ts';

export function FKeyToggles({ s, prefix, compact }: { s: Session; prefix: string; compact?: boolean }) {
  return (
    <>
      {FKEYS.map((d) => (
        <button
          key={d.key}
          class={`fkey${d.on(s) ? ' on' : ''}`}
          aria-pressed={d.on(s)}
          data-testid={`${prefix}-${d.key}`}
          title={`${d.label} (${d.key})`}
          onClick={() => (d.toggle(s), s.changed())}
        >
          {compact ? d.key : d.label} {!compact && <span class="muted">{d.key}</span>}
        </button>
      ))}
    </>
  );
}
