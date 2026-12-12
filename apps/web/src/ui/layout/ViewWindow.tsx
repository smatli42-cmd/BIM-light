// E – okno pohledu (koncepce rozhraní, část 2): hlavička se záložkou pohledu, novým pohledem
// a měřítkem, pod ní výkres; nebo řez / pohled (fasáda) otevřený do okna (section-windows.ts). Oken může být víc vedle sebe; aktivní má modrý rámeček (UI4).
import { useState } from 'preact/hooks';
import { DrawingCanvas } from '../../canvas/DrawingCanvas.tsx';
import type { Controller } from '../../interaction/controller.ts';
import type { Session } from '../../session/session.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';
import { CanvasOverlays } from '../Overlays.tsx';
import { activate, setWindowView } from '../../session/windows.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { useSession } from '../use-session.ts';
import { NewView, ScaleSelect } from '../ViewControls.tsx';
import {
  windowCabinet,
  windowRoomElevation,
  windowSchedule,
  windowSection,
  windowSheet,
} from '../../session/section-windows.ts';
import { CabinetEditorWindowView } from '../cabinet-editor/CabinetEditorWindowView.tsx';
import { SheetWindowView } from '../sheet/SheetWindowView.tsx';
import { RoomElevationWindowView } from '../room-elevation/RoomElevationWindowView.tsx';
import { ScheduleWindowView } from '../schedule/ScheduleWindowView.tsx';
import { PlanWindowTabs } from './WindowTabs.tsx';
import { SectionWindowView } from '../section/SectionWindowView.tsx';
import { TempFrame } from '../TempFrame.tsx';
import { SkippedNotice } from '../SkippedNotice.tsx';

function storeyLabel(s: Session, storeyId: string): string {
  const st = s.model.storeys[storeyId];
  if (!st) return '';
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
  const re = windowRoomElevation(p.s, p.index);
  if (re) return <RoomElevationWindowView s={p.s} index={p.index} e={re} cls={cls} />;
  const sec = windowSection(p.s, p.index);
  if (sec) return <SectionWindowView s={p.s} index={p.index} sec={sec} cls={cls} />;
  return <PlanWindow {...p} cls={cls} />;
}

function PlanWindow(p: { s: Session; controller: Controller; index: number; cls: string }) {
  const { s, controller, index, cls } = p;
  const [adding, setAdding] = useState(false);
  const active = index === s.active;
  const v = s.model.views[s.windows[index]?.viewId ?? ''] ?? s.view;
  return (
    <section class={cls} data-testid={active ? 'window' : 'window-passive'}>
      <div class="window-head" onMouseDown={() => activate(s, index)}>
        <PlanWindowTabs s={s} index={index} />
        <span class="window-tab">
          <Icon name="plan" size={16} />
          <select
            data-testid={active ? 'view-select' : 'view-select-passive'}
            value={v.id}
            onChange={(e) => setWindowView(s, index, e.currentTarget.value)}
          >
            {Object.values(s.model.views).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </span>
        {adding ? (
          <NewView s={s} onDone={() => setAdding(false)} />
        ) : (
          <IconButton
            icon="view-new"
            label="Nový pohled"
            description="Vytvoří pohled podlaží s vlastním stylem a měřítkem (jako kopie půdorysu)."
            testid={active ? 'new-view-open' : 'new-view-open-passive'}
            onClick={() => setAdding(true)}
          />
        )}
        <span class="spacer" />
        <ScaleSelect
          value={v.scale}
          onPick={(scale) => s.run('view.setScale', { viewId: v.id, scale })}
          testid={active ? 'view-scale' : 'view-scale-passive'}
        />
      </div>
      <main class="workspace">
        <span class="view-label">{storeyLabel(s, v.storeyId)}</span>
        <DrawingCanvas session={s} controller={controller} index={index} />
        <TempFrame s={s} viewId={v.id} temp={v.temporary} />
        <SkippedNotice s={s} target="view" id={v.id} />
        {active && <CanvasOverlays session={s} />}
      </main>
    </section>
  );
}
