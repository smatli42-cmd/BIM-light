// Obsah → Projekt → Výkresy obkladu (rozvinuté pohledy místností, prvky stavby 9): klik otevře výkres
// v okně, ve kterém se pracuje (jako řez); zvýrazněný = v aktivním okně. Dvojklik přejmenuje
// (roomElevation.update), Delete smaže. Nový se zakládá z info boxu místnosti (Povrchy → Výkres obkladu).
import type { RoomElevation } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { activeTabOf, openRoomElevation } from '../../session/section-windows.ts';
import { Icon } from '../icons/Icon.tsx';

function Rename(p: { s: Session; e: RoomElevation; done: () => void }) {
  const closed = useRef(false);
  const close = () => ((closed.current = true), p.done());
  const commit = (name: string) => {
    if (closed.current) return;
    if (name.trim() && name.trim() !== p.e.name)
      p.s.run('roomElevation.update', { roomElevationId: p.e.id, name });
    close();
  };
  return (
    <input
      data-testid="rename-elevation"
      class="content-rename"
      defaultValue={p.e.name}
      ref={(el) => el?.focus()}
      onBlur={(ev) => commit(ev.currentTarget.value)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') commit(ev.currentTarget.value);
        if (ev.key === 'Escape') close();
        ev.stopPropagation();
      }}
    />
  );
}

function Item(p: { s: Session; e: RoomElevation }) {
  const [editing, setEditing] = useState(false);
  const { s, e } = p;
  if (editing) return <Rename s={s} e={e} done={() => setEditing(false)} />;
  return (
    <button
      data-testid={`open-elevation-${e.name}`}
      class={activeTabOf(s, 'roomElevation') === e.id ? 'active' : ''}
      title="Klik otevře, dvojklik přejmenuje, Delete smaže"
      onClick={() => openRoomElevation(s, e.id)}
      onDblClick={() => setEditing(true)}
      onKeyDown={(ev) => {
        if (ev.key !== 'Delete') return;
        ev.stopPropagation();
        s.run('roomElevation.delete', { roomElevationId: e.id });
      }}
    >
      <Icon name="elevation" size={16} />
      <span class="content-name">{e.name}</span>
    </button>
  );
}

export function RoomElevations({ s }: { s: Session }) {
  const items = Object.values(s.model.roomElevations);
  return (
    <>
      <div class="content-group">Výkresy obkladu</div>
      <ul class="content-list" data-testid="content-room-elevations">
        {items.map((x) => (
          <li key={x.id}>
            <Item s={s} e={x} />
          </li>
        ))}
        {!items.length && <li class="muted">žádné – info box místnosti → Výkres obkladu</li>}
      </ul>
    </>
  );
}
