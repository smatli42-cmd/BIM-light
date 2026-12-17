// Lišta záložek pohledů v záhlaví okna (pokyn uživatele 2026-11-27, princip Arditu; vlastní ikony): ikona podle
// druhu pohledu, název, × zavře. Když se záložky nevejdou, zúží se (název se zkrátí „…“) a lišta se posouvá.
import type { Session } from '../../session/session.ts';
import {
  closeTab,
  currentTab,
  sameTab,
  showPlanTab,
  tabKey,
  windowTabs,
  type ViewTab,
} from '../../session/tabs.ts';
import { activate } from '../../session/windows.ts';
import { flag } from '../../flags.ts';
import { sheetName, sheetNumber, viewDiff, type Model } from '@bim-light/core';
import { open3DView } from '../../view3d/state.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

export function tabIcon(s: Session, t: ViewTab): IconName {
  if (t.kind === 'plan') return 'plan';
  if (t.kind === 'schedule') return 'table';
  if (t.kind === '3d') return 'cube';
  if (t.kind === 'roomElevation') return 'elevation';
  if (t.kind === 'sheet') return 'sheet';
  if (t.kind === 'cabinet') return 'cabinet';
  return s.model.sections[t.id]?.kind === 'elevation' ? 'elevation' : 'section';
}

/** Název záložky výkresu: „D.1.1.01 · Půdorys 1.NP“ (bez čísla jen název). */
function sheetTabLabel(m: Model, id: string): string {
  const sh = m.sheets[id];
  if (!sh) return '?';
  const n = sheetNumber(m, sh);
  return n ? `${n} · ${sheetName(m, sh)}` : sheetName(m, sh);
}

/** Název záložky: podlaží u pracovního okna („1.NP“), jinak název pohledu, řezu, výkazu. */
export function tabLabel(s: Session, t: ViewTab): string {
  if (t.kind === 'plan') {
    const v = s.model.views[t.id];
    if (!v) return '?';
    return v.saved ? v.name : (s.model.storeys[v.storeyId]?.name ?? v.name);
  }
  if (t.kind === 'section') return s.model.sections[t.id]?.name ?? '?';
  if (t.kind === 'schedule') return s.model.schedules[t.id]?.name ?? '?';
  if (t.kind === 'roomElevation') return s.model.roomElevations[t.id]?.name ?? '?';
  if (t.kind === 'sheet') return sheetTabLabel(s.model, t.id);
  if (t.kind === 'cabinet') {
    const c = s.model.cabinets?.[t.id];
    return c ? `Editor skříně · ${c.mark}` : '?';
  }
  return s.model.views3d[t.id]?.name ?? '?';
}

/** Značka uloženého pohledu v záložce: ● upraveno oproti stylu, 🔒 zamčeno (návrh šablon a pohledů 3.3). */
export function TabMark({ s, t }: { s: Session; t: ViewTab }) {
  const v = t.kind === 'plan' ? s.model.views[t.id] : undefined;
  if (!v?.saved) return null;
  if (v.locked)
    return (
      <span class="tab-mark" data-testid="tab-locked" title="Přesně podle stylu">
        🔒
      </span>
    );
  return viewDiff(s.model.display, v).length ? (
    <span class="tab-mark changed" data-testid="tab-changed" title="Upraveno oproti stylu">
      ●
    </span>
  ) : null;
}

/** „· pracovní“ u záložky pracovního okna podlaží (návrh ovládání pohledů, bod 4). */
function WorkingMark({ s, t }: { s: Session; t: ViewTab }) {
  if (t.kind !== 'plan' || s.model.views[t.id]?.saved !== false) return null;
  return (
    <span class="tab-working" data-testid="tab-working">
      · pracovní
    </span>
  );
}

export function WindowTabs(p: {
  s: Session;
  tabs: readonly ViewTab[];
  current: ViewTab;
  /** Přípona testid (aktivní okno bez přípony, neaktivní „-passive“, 3D okno „-3d“). */
  suffix: string;
  onPick: (t: ViewTab) => void;
  onClose: (t: ViewTab) => void;
}) {
  const { s } = p;
  return (
    <div class="window-tabs" role="tablist" data-testid={`window-tabs${p.suffix}`}>
      {p.tabs.map((t) => {
        const label = tabLabel(s, t);
        const on = sameTab(t, p.current);
        return (
          <div key={tabKey(t)} class={on ? 'view-tab active' : 'view-tab'} title={label}>
            <button
              role="tab"
              aria-selected={on}
              data-testid={`tab${p.suffix}-${label}`}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => p.onPick(t)}
            >
              <Icon name={tabIcon(s, t)} size={14} />
              <span>{label}</span>
              <WorkingMark s={s} t={t} />
              <TabMark s={s} t={t} />
            </button>
            {p.tabs.length > 1 && (
              <button
                class="view-tab-close"
                aria-label={`Zavřít ${label}`}
                data-testid={`tab-close${p.suffix}-${label}`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => p.onClose(t)}
              >
                ×
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Záložky okna `index`: seznam, otevřená, klik (přepne okno) a zavření (i pro lištu přes celé okno, R2). */
export function windowTabGroup(s: Session, index: number) {
  const w = s.windows[index];
  if (!w) return null;
  const pick = (t: ViewTab) => {
    activate(s, index);
    if (t.kind === '3d') open3DView(s, t.id);
    else showPlanTab(s, index, t);
  };
  const close = (t: ViewTab) => closeTab(s, index, t, pick);
  return { tabs: windowTabs(s, index), current: currentTab(s, w), pick, close };
}

/** Záložky okna půdorysu / řezu / výkazu `index` (klik přepne okno, × zavře). */
export function PlanWindowTabs({ s, index }: { s: Session; index: number }) {
  // Revize rozhraní R2: záložky jsou v liště přes celé okno (TabStrip).
  if (flag('rozhrani-lista')) return null;
  const g = windowTabGroup(s, index);
  if (!g) return null;
  const suffix = index === s.active ? '' : '-passive';
  return (
    <WindowTabs s={s} tabs={g.tabs} current={g.current} suffix={suffix} onPick={g.pick} onClose={g.close} />
  );
}
