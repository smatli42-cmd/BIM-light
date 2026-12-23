// Obsah → Projekt → Podlaží (koncepce rozhraní, část 4; správa podlaží 2026-12-01): seznam podlaží odshora,
// klik otevře pracovní okno podlaží, dvojklik přejmenuje (storey.update), pravý klik i ⚙ v hlavičce otevřou
// okno Nastavení podlaží (vzor Archicad: Nastavení podlaží z navigátoru).
import { storeysOf, type Storey } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { openStorey } from '../../session/sets.ts';
import { activeTabOf } from '../../session/section-windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { openStoreySettings, renameStorey } from '../storeys/storey-actions.ts';

const sign = (e: number) => (e > 0 ? `+${e}` : e < 0 ? `−${Math.abs(e)}` : '±0');

function RenameInput(p: { s: Session; st: Storey; done: () => void }) {
  // Esc zavře pole bez změny; blur při zavření pak už nic nepřejmenuje.
  const closed = useRef(false);
  const close = () => ((closed.current = true), p.done());
  const commit = (name: string) => closed.current || (renameStorey(p.s, p.st.id, name), close());
  return (
    <input
      data-testid="rename-storey"
      class="content-rename"
      defaultValue={p.st.name}
      ref={(el) => el?.focus()}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget.value);
        if (e.key === 'Escape') close();
        e.stopPropagation();
      }}
    />
  );
}

function Item({ s, st }: { s: Session; st: Storey }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <RenameInput s={s} st={st} done={() => setEditing(false)} />;
  const active = !s.view.saved && s.storeyId === st.id && activeTabOf(s, 'plan') === s.viewId;
  return (
    <button
      data-testid={`open-storey-${st.name}`}
      class={active ? 'active' : ''}
      title="Klik otevře, dvojklik přejmenuje, pravý klik = Nastavení podlaží"
      onClick={() => openStorey(s, st.id)}
      onDblClick={() => setEditing(true)}
      onContextMenu={(e) => (e.preventDefault(), openStoreySettings(s, st.id))}
    >
      <Icon name="plan" size={16} />
      <span>{st.name}</span>
      <span class="muted">{sign(st.elevation)}</span>
    </button>
  );
}

export function Storeys({ s }: { s: Session }) {
  const buildingId = s.model.storeys[s.storeyId]?.buildingId ?? '';
  const stack = [...storeysOf(s.model, buildingId)].reverse();
  return (
    <>
      <div class="content-group content-group-row">
        <span>Podlaží</span>
        <button
          class="content-add"
          data-testid="storeys-settings"
          title="Nastavení podlaží: vložit nad / pod, duplikovat, smazat, úrovně a výšky"
          aria-label="Nastavení podlaží"
          onClick={() => openStoreySettings(s)}
        >
          <Icon name="settings" size={16} />
        </button>
      </div>
      <ul class="content-list" data-testid="content-storeys">
        {stack.map((st) => (
          <li key={st.id}>
            <Item s={s} st={st} />
          </li>
        ))}
      </ul>
    </>
  );
}
