// Info box místnosti – odkazová čára razítka (pokyn uživatele 2026-11-30; Revit Room Tag – Leader):
// zapnout / vypnout, zakončení, rovná čára bez lomů, konec zpět do bodu místnosti. Body se táhnou úchyty.
import { LEADER_END_MARKS, type LeaderEndMark, type Room, type RoomTagLeader } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

const MARKS: Record<LeaderEndMark, string> = { dot: 'Tečka', arrow: 'Šipka', none: 'Bez zakončení' };

interface ButtonsProps {
  l: RoomTagLeader;
  set: (p: Record<string, unknown>) => void;
  remove: (index: number) => void;
}

function LeaderButtons({ l, set, remove }: ButtonsProps) {
  return (
    <div class="row-buttons">
      {l.elbows.length > 0 && (
        <button data-testid="room-leader-straight" onClick={() => set({ elbows: [] })}>
          Rovná čára (bez lomů)
        </button>
      )}
      {/* Jediný lom odebere už Rovná čára; víc lomů je číslovaných od razítka. */}
      {l.elbows.length > 1 &&
        l.elbows.map((_, i) => (
          <button key={i} data-testid={`room-leader-elbow-${i}`} onClick={() => remove(i)}>
            Odebrat {i + 1}. lom
          </button>
        ))}
      {l.end && (
        <button data-testid="room-leader-attach" onClick={() => set({ end: null })}>
          Konec do bodu místnosti
        </button>
      )}
    </div>
  );
}

export function RoomLeaderFields({ s, r }: { s: Session; r: Room }) {
  const l = r.tagLeader;
  const set = (p: Record<string, unknown>) => s.run('room.setTagLeader', { roomIds: [r.id], ...p });
  return (
    <div data-testid="room-leader">
      <label
        class="check"
        title="Čára od razítka do místnosti – když je místnost malá a razítko je vedle. Zapne se sama, když razítko posuneš mimo místnost."
      >
        <input
          type="checkbox"
          data-testid="room-leader-on"
          checked={!!l}
          onChange={(e) => set({ on: e.currentTarget.checked })}
        />
        Odkazová čára
      </label>
      {l && (
        <>
          <label>
            Zakončení
            <select
              data-testid="room-leader-mark"
              value={l.endMark ?? 'dot'}
              onChange={(e) => set({ endMark: e.currentTarget.value })}
            >
              {LEADER_END_MARKS.map((m) => (
                <option key={m} value={m}>
                  {MARKS[m]}
                </option>
              ))}
            </select>
          </label>
          <p class="muted">
            Táhni čtvereček (konec, lom); kolečko v půlce úseku přidá lom, odebereš ho tlačítkem tady nebo
            pravým klikem.
          </p>
          <LeaderButtons
            l={l}
            set={set}
            remove={(index) => s.run('room.removeTagLeaderElbow', { roomId: r.id, index })}
          />
        </>
      )}
    </div>
  );
}
