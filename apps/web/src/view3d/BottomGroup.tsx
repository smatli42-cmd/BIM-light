// Zobrazit výběr ve 3D (F4) a Zobrazit vše ve 3D (Ctrl+F4; koncepce rozhraní, část 2 G, řádek 10) v nabídce
// „Zobrazení ⋯“ spodní lišty (připomínka uživatele 2026-11-30). Obojí otevře 3D okno vedle půdorysu.
import type { Session } from '../session/session.ts';
import type { MoreToggle } from '../ui/bottom/MoreMenu.tsx';
import { active3d, show3D, view3d } from './state.ts';
import { slovo } from '../session/sada-okna.ts';

export function view3dToggles(s: Session): MoreToggle[] {
  const st = view3d(s);
  const only = active3d(s).temporary?.mode === 'isolate';
  return [
    {
      icon: 'cube-selection',
      label: 'Zobrazit výběr ve 3D',
      shortcut: 'F4',
      description: 'Otevře 3D okno vedle půdorysu jen s vybranými prvky (bez výběru celý model).',
      testid: 'show-3d-selection',
      pressed: st.open && only,
      onPick: () => show3D(s, true),
    },
    {
      icon: 'cube',
      label: 'Zobrazit vše ve 3D',
      shortcut: 'Ctrl+F4',
      description: slovo(
        'Otevře 3D okno vedle půdorysu s celým modelem podle stylu a filtru rekonstrukce pohledu.',
        'Otevře 3D okno vedle půdorysu s celým modelem podle sady a filtru rekonstrukce pohledu.',
      ),
      testid: 'show-3d-all',
      pressed: st.open && !only,
      onPick: () => show3D(s, false),
    },
  ];
}
