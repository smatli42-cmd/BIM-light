// Co ukáže info box podle revize rozhraní R5 (přepínač rozhrani-infobox): okno výkresu → výkres (nebo
// otevřené razítko), okno výkazu → výkaz, půdorys / řez / 3D bez výběru s nástrojem Vybrat → nastavení
// pohledu. Jinak null a info box zůstává jako dosud (nástroj, výběr).
import type { VNode } from 'preact';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { currentTab } from '../../session/tabs.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { ScheduleInfo } from './ScheduleInfo.tsx';
import { SheetInfo } from './SheetInfo.tsx';
import { ViewInfo } from './ViewInfo.tsx';

export function r5Panel(s: Session): VNode | null {
  if (!flag('rozhrani-infobox')) return null;
  const w = s.windows[s.active];
  const t = w && !is3DFocused(s) ? currentTab(s, w) : null;
  if (t?.kind === 'sheet') {
    const sh = s.model.sheets[t.id];
    return sh ? <SheetInfo s={s} sh={sh} /> : null;
  }
  if (t?.kind === 'schedule') {
    const d = s.model.schedules[t.id];
    return d ? <ScheduleInfo s={s} d={d} /> : null;
  }
  if (t?.kind === 'cabinet' || t?.kind === 'roomElevation') return null;
  if (s.tool.id !== 'select' || !s.selection.empty) return null;
  return <ViewInfo s={s} />;
}
