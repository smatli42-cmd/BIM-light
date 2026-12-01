// Obsah → Projekt (koncepce rozhraní, část 4): místa v modelu. Klik na podlaží otevře jeho pracovní okno
// (nastavení se mění volně, výkresy se nemění), klik na 3D pohled otevře 3D okno, klik na řez okno řezu. Zvýrazněná položka =
// okno, ve kterém se pracuje. Pořadí skupin jako Ardit: Podlaží, Řezy, Pohledy, 3D, Výkazy, Skupiny prvků.
// Nastavení podlaží je samostatné okno (⚙ u Podlaží, pravý klik na podlaží, Nastavení ▸ Nastavení podlaží…).
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Storeys } from './Storeys.tsx';
import { Schedules } from './Schedules.tsx';
import { Groups } from './Groups.tsx';
import { Sections } from './Sections.tsx';
import { active3d, is3DFocused, open3DView, view3d } from '../../view3d/state.ts';

export function ProjectTab({ s }: { s: Session }) {
  const focused3d = is3DFocused(s);
  const shown3d = view3d(s).open ? active3d(s).id : null;
  return (
    <>
      <Storeys s={s} />
      <Sections s={s} />
      <div class="content-group">3D</div>
      <ul class="content-list" data-testid="content-3d">
        {Object.values(s.model.views3d).map((v) => (
          <li key={v.id}>
            <button
              data-testid={`open-3d-${v.name}`}
              class={focused3d && shown3d === v.id ? 'active' : ''}
              onClick={() => open3DView(s, v.id)}
            >
              <Icon name="cube" size={16} />
              <span>{v.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <Schedules s={s} />
      <Groups s={s} />
    </>
  );
}
