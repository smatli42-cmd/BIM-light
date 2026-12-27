// Skupiny záložek lišty přes celé okno (revize rozhraní R2): jedna skupina na okno pohledu v pořadí zleva,
// za nimi 3D okno, je-li otevřené (samotné 3D = jen jeho skupina). Klik a × dělají totéž co dřív záložky
// v záhlaví okna (session/tabs.ts, view3d/Tabs3D.tsx); stav obrazovky, ne data projektu.
import { currentTab, type ViewTab } from '../../session/tabs.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { focus3D, is3DFocused, view3d } from '../../view3d/state.ts';
import { tabs3DGroup } from '../../view3d/Tabs3D.tsx';
import { windowTabGroup } from './WindowTabs.tsx';

export interface TabGroup {
  readonly key: string;
  /** Pořadí okna pohledu; 3D ho nemá. */
  readonly index?: number;
  readonly tabs: readonly ViewTab[];
  readonly current: ViewTab;
  /** Okno, ve kterém se pracuje (otevřená záložka plně modrá). */
  readonly focused: boolean;
  /** Přípona testid záložek (aktivní okno bez přípony, ostatní „-passive“, 3D „-3d“). */
  readonly suffix: string;
  pick(t: ViewTab): void;
  close(t: ViewTab): void;
  /** Zavřít ostatní: nechá jen otevřenou záložku. */
  keepOnly(): void;
}

function group3D(s: Session): TabGroup {
  const g = tabs3DGroup(s);
  return {
    key: '3d',
    ...g,
    focused: is3DFocused(s) || view3d(s).solo,
    suffix: '-3d',
    pick: (t) => (focus3D(s), g.pick(t)),
    keepOnly: () => {
      view3d(s).tabs = [g.current];
      s.changed();
    },
  };
}

export function tabGroups(s: Session): TabGroup[] {
  if (view3d(s).open && view3d(s).solo) return [group3D(s)];
  const out: TabGroup[] = [];
  s.windows.forEach((w, i) => {
    const g = windowTabGroup(s, i);
    if (!g) return;
    out.push({
      key: `w${i}`,
      index: i,
      ...g,
      focused: i === s.active && !is3DFocused(s),
      suffix: i === s.active ? '' : '-passive',
      pick: (t) => (activate(s, i), g.pick(t)),
      keepOnly: () => {
        w.tabs = [currentTab(s, w)];
        s.changed();
      },
    });
  });
  if (view3d(s).open) out.push(group3D(s));
  return out;
}

/** Skupiny nabídky „+N ▾“ (maketa: Pohledy / Výkazy / Výkresy a editory). */
export const TAB_KINDS: readonly (readonly [string, readonly ViewTab['kind'][]])[] = [
  ['Pohledy', ['plan', 'site', 'section', 'roomElevation', 'footing', '3d']],
  ['Výkazy', ['schedule']],
  ['Výkresy a editory', ['sheet', 'cabinet', 'assembly', 'itemTemplate']],
];
