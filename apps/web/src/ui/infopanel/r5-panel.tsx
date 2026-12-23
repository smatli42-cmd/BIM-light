// Co ukáže info box podle revize rozhraní R5 (schválena 2026-12-18): okno výkresu → výkres (nebo
// otevřené razítko), okno výkazu → výkaz, půdorys / řez / 3D bez výběru s nástrojem Vybrat → nastavení
// pohledu. Jinak null a info box zůstává jako dosud (nástroj, výběr) – i v otevřeném razítku, když
// je v něm něco vybrané nebo běží kreslicí nástroj (posun o rozměr, vlastnosti čáry).
import type { VNode } from 'preact';
import { groupUi } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { currentTab } from '../../session/tabs.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { blockOn } from '../sheet/sheet-ui.ts';
import { LabelInfo, selectedLabels } from './LabelInfo.tsx';
import { ScheduleInfo } from './ScheduleInfo.tsx';
import { SheetInfo } from './SheetInfo.tsx';
import { ViewInfo } from './ViewInfo.tsx';
import { terrainSelected } from '../../session/terrain-ui.ts';
import { SiteInfo } from '../site/SiteInfo.tsx';
import { TerrainInfo } from '../terrain/TerrainInfo.tsx';

export function r5Panel(s: Session): VNode | null {
  const w = s.windows[s.active];
  const t = w && !is3DFocused(s) ? currentTab(s, w) : null;
  if (t?.kind === 'sheet') {
    if (blockOn(s, t.id) && (s.tool.id !== 'select' || !s.selection.empty)) return null;
    const sh = s.model.sheets[t.id];
    return sh ? <SheetInfo s={s} sh={sh} /> : null;
  }
  if (t?.kind === 'site') {
    const v = s.model.views[t.id];
    return v ? <SiteInfo s={s} v={v} /> : null;
  }
  if (t?.kind === 'schedule') {
    const d = s.model.schedules[t.id];
    return d ? <ScheduleInfo s={s} d={d} /> : null;
  }
  if (
    t?.kind === 'cabinet' ||
    t?.kind === 'assembly' ||
    t?.kind === 'itemTemplate' ||
    t?.kind === 'roomElevation'
  )
    return null;
  // Vybrané popisky prvků (maketa editoru popisek I1): typ, poloha a čára, prvek, vazba.
  const labels = s.tool.id === 'select' ? selectedLabels(s) : null;
  if (labels) return <LabelInfo s={s} labels={labels} />;
  if (terrainSelected(s)) return <TerrainInfo s={s} />;
  if (s.tool.id !== 'select' || !s.selection.empty) return null;
  // Úprava skupiny bez výběru: info box = seznam prvků skupiny (maketa menu skupiny A1).
  if (groupUi(s).edit) return null;
  return <ViewInfo s={s} />;
}
