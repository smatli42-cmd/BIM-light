// Obsah → Projekt (koncepce rozhraní, část 4): místa v modelu. Klik na podlaží otevře jeho pracovní okno
// (nastavení se mění volně, výkresy se nemění), klik na 3D pohled otevře 3D okno, klik na řez okno řezu. Zvýrazněná položka =
// okno, ve kterém se pracuje. Pořadí skupin jako Ardit: Podlaží, Řezy, Pohledy, 3D, Výkazy, Skupiny prvků.
// Nastavení podlaží je samostatné okno (⚙ u Podlaží, pravý klik na podlaží, Nastavení ▸ Nastavení podlaží…).
import type { View3d } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { isRenameKey, RenameInput } from './RenameInput.tsx';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Storeys } from './Storeys.tsx';
import { Schedules } from './Schedules.tsx';
import { Groups } from './Groups.tsx';
import { Sections } from './Sections.tsx';
import { active3d, is3DFocused, open3DView, view3d } from '../../view3d/state.ts';

/** 3D pohled: klik otevře, dvojklik nebo F2 přejmenuje, Delete smaže (jako řezy). */
function View3DItem({ s, v, active }: { s: Session; v: View3d; active: boolean }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <RenameInput
        value={v.name}
        testid="rename-3d"
        onCommit={(name) => s.run('view3d.rename', { viewId: v.id, name })}
        done={() => setEditing(false)}
      />
    );
  const key = (e: KeyboardEvent) => {
    if (isRenameKey(e)) return (e.preventDefault(), setEditing(true));
    if (e.key !== 'Delete') return;
    e.stopPropagation();
    s.run('view3d.delete', { viewId: v.id });
  };
  return (
    <button
      data-testid={`open-3d-${v.name}`}
      class={active ? 'active' : ''}
      title="Klik otevře, dvojklik přejmenuje, Delete smaže"
      onClick={() => open3DView(s, v.id)}
      onDblClick={() => setEditing(true)}
      onKeyDown={key}
    >
      <Icon name="cube" size={16} />
      <span>{v.name}</span>
    </button>
  );
}

export function ProjectTab({ s }: { s: Session }) {
  const focused3d = is3DFocused(s);
  // 3D pohled výkresu kusu je jen u svého kusu (připomínka uživatele 2026-12-27).
  const views = Object.values(s.model.views3d).filter((v) => !v.piece);
  const shown3d = view3d(s).open ? active3d(s).id : null;
  return (
    <>
      <Storeys s={s} />
      <Sections s={s} />
      <div class="content-group">3D</div>
      <ul class="content-list" data-testid="content-3d">
        {views.map((v) => (
          <li key={v.id}>
            <View3DItem s={s} v={v} active={focused3d && shown3d === v.id} />
          </li>
        ))}
      </ul>
      <Schedules s={s} />
      <Groups s={s} />
    </>
  );
}
