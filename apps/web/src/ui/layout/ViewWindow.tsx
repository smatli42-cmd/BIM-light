// E – okno pohledu (koncepce rozhraní, část 2): výkres bez záhlaví (záložky, sada a měřítko jsou v liště
// přes celé okno, revize rozhraní R2); nebo řez / pohled (fasáda) otevřený do okna (section-windows.ts). Oken může být víc vedle sebe; aktivní má modrý rámeček (UI4).
import { DrawingCanvas } from '../../canvas/DrawingCanvas.tsx';
import type { View } from '@bim-light/core';
import type { Controller } from '../../interaction/controller.ts';
import { groupName } from '../../session/group-inner.ts';
import { groupUi } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { CanvasOverlays } from '../Overlays.tsx';
import { is3DFocused } from '../../view3d/state.ts';
import { useSession } from '../use-session.ts';
import {
  windowCabinet,
  windowRoomElevation,
  windowSchedule,
  windowSection,
  windowSheet,
  windowSite,
} from '../../session/section-windows.ts';
import { CabinetEditorWindowView } from '../cabinet-editor/CabinetEditorWindowView.tsx';
import { windowAssembly } from '../../session/assembly-editor.ts';
import { AssemblyEditorWindowView } from '../assembly-editor/AssemblyEditorWindowView.tsx';
import { windowTemplate } from '../../session/template-editor.ts';
import { TemplateEditorWindowView } from '../template-editor/TemplateEditorWindowView.tsx';
import { windowFooting } from '../../session/footing-along.ts';
import { UnrolledWindowView } from '../footing/UnrolledWindowView.tsx';
import { SiteWindowView } from '../site/SiteWindowView.tsx';
import { SheetWindowView } from '../sheet/SheetWindowView.tsx';
import { RoomElevationWindowView } from '../room-elevation/RoomElevationWindowView.tsx';
import { ScheduleWindowView } from '../schedule/ScheduleWindowView.tsx';
import { SectionWindowView } from '../section/SectionWindowView.tsx';
import { SavedFrame, SavedTag } from '../SavedFrame.tsx';
import { framedView } from '../../session/saved-window.ts';
import { TempFrame } from '../TempFrame.tsx';
import { HiddenLinesNotice } from '../HiddenLines.tsx';
import { SkippedNotice } from '../SkippedNotice.tsx';

function viewLabel(s: Session, v: View): string {
  const st = s.model.storeys[v.storeyId];
  if (!st) return '';
  if (v.kind === 'foundation') return `Půdorys základů · pod ${st.name}`;
  if (v.kind === 'ceiling') return `Výkres podhledů ${st.name}`;
  const e = st.elevation;
  return `Půdorys · ${st.name} (${e > 0 ? '+' : e < 0 ? '−' : '±'}${Math.abs(e)})`;
}

/** Okno: výkaz, výkres obkladu nebo řez / pohled, je-li do něj otevřený, jinak půdorys. */
export function ViewWindow(p: { s: Session; controller: Controller; index: number }) {
  useSession(p.s);
  const active = p.index === p.s.active;
  const cls = active && !is3DFocused(p.s) ? 'window active' : 'window';
  const sheet = windowSheet(p.s, p.index);
  if (sheet) return <SheetWindowView s={p.s} index={p.index} sh={sheet} cls={cls} />;
  const schedule = windowSchedule(p.s, p.index);
  if (schedule) return <ScheduleWindowView s={p.s} index={p.index} scheduleId={schedule} cls={cls} />;
  const cab = windowCabinet(p.s, p.index);
  if (cab) return <CabinetEditorWindowView s={p.s} index={p.index} id={cab} cls={cls} />;
  const asm = windowAssembly(p.s, p.index);
  if (asm) return <AssemblyEditorWindowView s={p.s} index={p.index} id={asm.id} cls={cls} />;
  const tpl = windowTemplate(p.s, p.index);
  if (tpl) return <TemplateEditorWindowView s={p.s} index={p.index} t={tpl} cls={cls} />;
  const re = windowRoomElevation(p.s, p.index);
  if (re) return <RoomElevationWindowView s={p.s} index={p.index} e={re} cls={cls} />;
  const strip = windowFooting(p.s, p.index);
  if (strip) return <UnrolledWindowView key={strip} s={p.s} index={p.index} id={strip} cls={cls} />;
  const site = windowSite(p.s, p.index);
  if (site) return <SiteWindowView s={p.s} index={p.index} v={site} cls={cls} />;
  const sec = windowSection(p.s, p.index);
  if (sec) return <SectionWindowView s={p.s} index={p.index} sec={sec} cls={cls} />;
  return <PlanWindow {...p} cls={cls} />;
}

function PlanWindow(p: { s: Session; controller: Controller; index: number; cls: string }) {
  const { s, controller, index, cls } = p;
  const active = index === s.active;
  const v = s.model.views[s.windows[index]?.viewId ?? ''] ?? s.view;
  const editing = groupUi(s).edit?.groupId;
  const saved = framedView(s, { kind: 'plan', id: v.id });
  return (
    <section class={cls} data-testid={active ? 'window' : 'window-passive'}>
      <main class={editing ? 'workspace group-editing' : 'workspace'}>
        <span class="view-label">
          {viewLabel(s, v)}
          {editing && (
            <span class="vlm" data-testid="group-edit-label">
              Úprava skupiny: {groupName(s, editing)}
            </span>
          )}
          <SavedTag s={s} index={index} saved={saved} />
        </span>
        <SavedFrame saved={saved} />
        <DrawingCanvas session={s} controller={controller} index={index} />
        <TempFrame s={s} viewId={v.id} temp={v.temporary} />
        <SkippedNotice s={s} target="view" id={v.id} />
        <HiddenLinesNotice s={s} viewId={v.id} />
        {active && <CanvasOverlays session={s} surface={`storey:${v.storeyId}`} />}
      </main>
    </section>
  );
}
