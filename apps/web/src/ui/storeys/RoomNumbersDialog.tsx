// Okno Přečíslovat místnosti (návrhy 30. 12., A15): první číslo řady a náhled, co z ní vyjde. Otevírá se
// z vybrané místnosti, z Nastavení podlaží a z nabídky podlaží v Obsahu; změnu dělá příkaz room.renumber.
import { canStartNumbers, firstRoomNumber, renumberedRooms, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { closeRoomNumbers, renumberedStorey } from '../../session/room-numbers.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';

/** „5 místností: 1.01 – 1.05“, nebo proč to nejde. */
function preview(s: Session, storeyId: Id, start: string): { ok: boolean; text: string } {
  if (!canStartNumbers(start)) return { ok: false, text: 'První číslo musí končit číslicí, např. 1.01.' };
  const all = renumberedRooms(s.model, storeyId, start);
  if (!all.length) return { ok: false, text: 'Na tomto podlaží nejsou místnosti.' };
  const changed = all.filter((c) => c.room.number !== c.number).length;
  const range = [...new Set([all[0]?.number, all.at(-1)?.number])].join(' – ');
  return { ok: true, text: `Vyjde ${range}. Místností ${all.length}, číslo se změní u ${changed}.` };
}

function Numbers({ s, storeyId }: { s: Session; storeyId: Id }) {
  const [start, setStart] = useState(() => firstRoomNumber(s.model, storeyId));
  const p = preview(s, storeyId, start);
  const close = () => closeRoomNumbers(s);
  const run = () => {
    if (s.run('room.renumber', { storeyId, start }).ok) close();
  };
  return (
    <Dialog
      title={`Přečíslovat místnosti – ${s.model.storeys[storeyId]?.name ?? ''}`}
      testid="room-numbers"
      size="sm"
      enter="field"
      onClose={close}
      footEnd={
        <>
          <Button onClick={close}>Zrušit</Button>
          <Button kind="primary" testid="room-numbers-ok" disabled={!p.ok} onClick={run}>
            Přečíslovat
          </Button>
        </>
      }
    >
      <div class="fields">
        <label>
          První číslo
          <input
            data-testid="room-numbers-start"
            value={start}
            ref={(el) => {
              if (el && !el.dataset['focused']) {
                el.dataset['focused'] = '1';
                el.focus();
              }
            }}
            onInput={(e) => setStart(e.currentTarget.value)}
          />
        </label>
      </div>
      <p class={p.ok ? 'muted' : 'bad'} data-testid="room-numbers-preview">
        {p.text}
      </p>
      <p class="muted">Po řádcích zleva shora, bourané místnosti nakonec. Ostatní podlaží se nezmění.</p>
    </Dialog>
  );
}

export function RoomNumbersDialog({ s }: { s: Session }) {
  useSession(s);
  const id = renumberedStorey(s);
  return id ? <Numbers key={id} s={s} storeyId={id} /> : null;
}
