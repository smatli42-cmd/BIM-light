// Záložky pohledů okna (pokyn uživatele 2026-11-27, princip Arditu; vlastní ikony): ikona podle druhu pohledu,
// název, značka uloženého pohledu a skupina záložek okna pro lištu přes celé okno (TabStrip, revize R2).
import { forgetView } from '../cabinet-editor/kept-view.ts';
import type { Session } from '../../session/session.ts';
import { closeTab, currentTab, showPlanTab, windowTabs, type ViewTab } from '../../session/tabs.ts';
import { stripPlace } from '../../session/footing-along.ts';
import { activate, setLayout } from '../../session/windows.ts';
import { sheetName, sheetNumber, type Model } from '@bim-light/core';
import { open3DView } from '../../view3d/state.ts';
import type { IconName } from '../icons/paths.ts';
import { assemblyTabLabel } from '../../session/assembly-editor.ts';
import { templateTabLabel } from '../../session/template-editor.ts';
import { shownDiff, slovo } from '../../session/sada-okna.ts';

export function tabIcon(s: Session, t: ViewTab): IconName {
  if (t.kind === 'plan') {
    const kind = s.model.views[t.id]?.kind;
    return kind === 'foundation' ? 'footing' : kind === 'ceiling' ? 'ceiling' : 'plan';
  }
  if (t.kind === 'site') return 'site';
  if (t.kind === 'schedule') return 'table';
  if (t.kind === '3d') return 'cube';
  if (t.kind === 'roomElevation') return 'elevation';
  if (t.kind === 'footing') return 'footing-step';
  if (t.kind === 'sheet') return 'sheet';
  if (t.kind === 'cabinet') return 'cabinet';
  if (t.kind === 'assembly') return 'assembly';
  if (t.kind === 'itemTemplate') return 'tpl';
  return s.model.sections[t.id]?.kind === 'elevation' ? 'elevation' : 'section';
}

/** Název záložky výkresu: „D.1.1.01 · Půdorys 1.NP“ (bez čísla jen název). */
function sheetTabLabel(m: Model, id: string): string {
  const sh = m.sheets[id];
  if (!sh) return '?';
  const n = sheetNumber(m, sh);
  return n ? `${n} · ${sheetName(m, sh)}` : sheetName(m, sh);
}

const capital = (t: string) => t.charAt(0).toLocaleUpperCase('cs') + t.slice(1);

/** Název záložky: podlaží u pracovního okna („1.NP“), jinak název pohledu, řezu, výkazu. `index` = okno záložky
 * (stejná sestava ve dvou oknech má v každém otevřený jiný kus). */
export function tabLabel(s: Session, t: ViewTab, index?: number): string {
  if (t.kind === 'plan') {
    const v = s.model.views[t.id];
    if (!v) return '?';
    return v.saved ? v.name : (s.model.storeys[v.storeyId]?.name ?? v.name);
  }
  if (t.kind === 'site') return s.model.views[t.id]?.name ?? '?';
  if (t.kind === 'section') return s.model.sections[t.id]?.name ?? '?';
  if (t.kind === 'schedule') return s.model.schedules[t.id]?.name ?? '?';
  if (t.kind === 'roomElevation') return s.model.roomElevations[t.id]?.name ?? '?';
  if (t.kind === 'footing') return `${capital(stripPlace(s, t.id))} pas – rozvinutý`;
  if (t.kind === 'sheet') return sheetTabLabel(s.model, t.id);
  if (t.kind === 'assembly') {
    const wins = index === undefined ? s.windows : s.windows.slice(index, index + 1);
    return assemblyTabLabel(s, t.id, wins.find((w) => w.assemblyEditorId === t.id)?.cabinetEditorId);
  }
  if (t.kind === 'itemTemplate') return templateTabLabel(s, t.id);
  if (t.kind === 'cabinet') {
    const c = s.model.cabinets?.[t.id];
    if (!c) return '?';
    // Stůl ani lavice není skříň: nové menu píše jméno kusu.
    return c.name ? `${c.name} ${c.mark}` : `Skříň ${c.mark}`;
  }
  return s.model.views3d[t.id]?.name ?? '?';
}

/** Značka uloženého pohledu v záložce: ● upraveno oproti stylu, 🔒 zamčeno (návrh šablon a pohledů 3.3). */
export function TabMark({ s, t }: { s: Session; t: ViewTab }) {
  const v = t.kind === 'plan' || t.kind === 'site' ? s.model.views[t.id] : undefined;
  if (!v?.saved) return null;
  if (v.locked)
    return (
      <span
        class="tab-mark"
        data-testid="tab-locked"
        title={slovo('Přesně podle stylu', 'Přesně podle sady')}
      >
        🔒
      </span>
    );
  return shownDiff(s.model.display, v).length ? (
    <span
      class="tab-mark changed"
      data-testid="tab-changed"
      title={slovo('Upraveno oproti stylu', 'Upraveno oproti sadě')}
    >
      ●
    </span>
  ) : null;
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
  // Rozvinutý pas, který je v druhém okně sám: zavře se i okno.
  const alone = (t: ViewTab) =>
    t.kind === 'footing' && s.windows.length > 1 && windowTabs(s, index).length < 2;
  const close = (t: ViewTab) => {
    if (!alone(t)) return (forgetView(s, index, t.id), closeTab(s, index, t, pick));
    activate(s, 1 - index);
    setLayout(s, 1);
  };
  return { tabs: windowTabs(s, index), current: currentTab(s, w), pick, close };
}
