// D – info box vlevo (koncepce rozhraní, část 2): nastavení aktivního nástroje, nebo vlastnosti
// vybraných prvků, po sekcích (krok UI2).
import type { Session } from '../../session/session.ts';
import { InfoContent, isCreateTool } from '../infobox/InfoContent.tsx';
import { selectionHeading } from '../infobox/selection-panels.tsx';
import { BeamPanel, beamPanelMode } from '../beam-panel/BeamPanel.tsx';
import { WindowPanel } from '../window-panel/WindowPanel.tsx';
import { windowPanelMode } from '../window-panel/pieces.ts';
import { r5Panel } from '../infopanel/r5-panel.tsx';
import { NewPanel, newPanelOn } from '../cabinet-menu/new/NewPanel.tsx';
import { ItemPanel, panelItem } from '../cabinet-menu/item/ItemPanel.tsx';
import { CeilingPanel, ceilingPanel } from '../ceiling/CeilingPanel.tsx';
import { FixturePanel } from '../fixtures/FixturePanel.tsx';
import { useSession } from '../use-session.ts';
import { toolLabel } from './tool-defs.ts';
import { editHeading } from '../group-edit/MemberList.tsx';

/** Nadpis: nástroj, nebo vybrané prvky podle tabulky druhů (selection-panels.tsx, revize 59-3). */
function heading(s: Session): { title: string; sub: string } {
  const edit = editHeading(s);
  if (edit) return edit;
  if (s.tool.id === 'hideLine') return { title: toolLabel(s), sub: 'jen v tomto výkresu' };
  const sel = selectionHeading(s);
  if ((!sel && s.tool.id !== 'select') || isCreateTool(s.tool.id))
    return { title: toolLabel(s), sub: 'Výchozí nastavení nových prvků' };
  return sel ?? { title: toolLabel(s), sub: 'nic nevybráno' };
}

export function InfoBox({ s }: { s: Session }) {
  useSession(s);
  if (newPanelOn(s)) return <NewPanel s={s} />;
  if (s.tool.id === 'fixture') return <FixturePanel s={s} />;
  const item = editHeading(s) ? null : panelItem(s);
  if (item) return <ItemPanel key={item.id} s={s} it={item} />;
  const ceiling = editHeading(s) ? null : ceilingPanel(s);
  if (ceiling) return <CeilingPanel s={s} shown={ceiling} />;
  const r5 = r5Panel(s);
  if (r5)
    return (
      <aside class="infobox panel ib5" data-testid="infobox">
        {r5}
      </aside>
    );
  const beams = beamPanelMode(s);
  if (beams) return <BeamPanel s={s} mode={beams} />;
  const windows = windowPanelMode(s);
  if (windows) return <WindowPanel s={s} mode={windows} />;
  const h = heading(s);
  return (
    <aside class="infobox panel" data-testid="infobox">
      <div class="infobox-head">
        <strong data-testid="infobox-title">{h.title}</strong>
        <span class="muted">{h.sub}</span>
      </div>
      <InfoContent s={s} />
    </aside>
  );
}
