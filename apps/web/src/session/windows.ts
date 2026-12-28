// Okna vedle sebe (koncepce rozhraní, části 2 E a G): rozvržení a aktivní okno. Nástroje, Obsah
// a spodní lišta pracují s aktivním oknem; neaktivní okno jen kreslí svůj pohled.
import type { Id } from '@bim-light/core';
import { Viewport } from '../canvas/viewport.ts';
import { STACK_SPLIT, type WindowState } from './screen.ts';
import type { Session } from './session.ts';
import { blur3D, close3D, is3DFocused, open3D, view3d } from '../view3d/state.ts';
import { currentTab, showPlanTab, tabExists, type ViewTab } from './tabs.ts';
import { confirmValueEdit } from './confirm-edit.ts';
import { restartTool } from './history.ts';

/** Dvě okna podhledu pod sebou a rozvržení, které bylo předtím. */
interface Stack {
  /** Podlaží podhledu, kterým vede řez ve spodním okně. */
  readonly storeyId: Id;
  /** Okna v původním pořadí a co ukazovala. */
  readonly was: readonly { readonly window: WindowState; readonly tab: ViewTab }[];
  readonly active: number;
  /** Vedle bylo otevřené 3D: na dobu dvou oken se zavře a potom vrátí. */
  readonly had3d: boolean;
}
const stacks = new WeakMap<Session, Stack>();

/** Podlaží, jehož podhled ukazují okna pod sebou; null = okna pod sebou nejsou. */
export const stackStorey = (s: Session): Id | null => (isStacked(s) && stacks.get(s)?.storeyId) || null;

/** Jsou okna pod sebou? S 3D oknem navíc se skládají vedle sebe jako vždy. */
export const isStacked = (s: Session): boolean => stacks.has(s) && s.windows.length === 2 && !view3d(s).open;

/** Okno, ve kterém se pracuje, nahoru a druhé pod něj; co v oknech bylo, zůstane v záložkách. */
export function stackWindows(s: Session) {
  if (isStacked(s)) return;
  const was = s.windows.map((window) => ({ window, tab: currentTab(s, window) }));
  // 3D otevřené až k dvěma oknům: platí rozvržení, které bylo před nimi.
  const kept = stacks.get(s);
  const next = { storeyId: s.storeyId, was, active: s.active, had3d: view3d(s).open, ...kept };
  if (view3d(s).open) close3D(s);
  const { width, height } = s.viewport;
  if (s.windows.length === 1) {
    // Výkres se zúží na horní část okna, střed kresby zůstane uprostřed.
    s.viewport.resize(width, height * STACK_SPLIT);
    setLayout(s, 2);
  }
  if (s.active !== 0) {
    s.windows.reverse();
    s.active = 0;
  }
  stacks.set(s, next);
  s.changed();
}

/** Okna pod sebou přejdou i do nového sezení s týmiž okny (načtená nová verze souboru, session/keep-view.ts). */
export function copyStack(from: Session, to: Session) {
  const st = stacks.get(from);
  const was = st?.was.flatMap(({ window, tab }) => {
    const same = to.windows[from.windows.indexOf(window)];
    return same && tabExists(to, tab) ? [{ window: same, tab }] : [];
  });
  if (!st || was?.length !== st.was.length) return;
  stacks.set(to, { ...st, was });
  checkStack(to);
}

/** Zpět na rozvržení, které bylo před Dvěma okny. */
export function unstackWindows(s: Session) {
  const st = stacks.get(s);
  stacks.delete(s);
  if (!st || st.was.length === 1) {
    s.active = 0;
    setLayout(s, 1);
  } else {
    const lower = s.windows[1];
    const old = st.was.find((w) => w.window === lower);
    if (old && old.tab.kind !== '3d') showPlanTab(s, 1, old.tab);
    if (st.was.every((w) => s.windows.includes(w.window))) {
      s.windows.splice(0, s.windows.length, ...st.was.map((w) => w.window));
      s.active = Math.min(st.active, s.windows.length - 1);
    }
  }
  if (st?.had3d && !view3d(s).open) open3D(s);
  s.changed();
}

/** Po každé změně modelu: podhled zmizel (Zpět, smazání), spodní okno s řezem nemá co ukázat. */
export function checkStack(s: Session) {
  const st = stacks.get(s);
  if (st && !Object.values(s.model.ceilings).some((c) => c.storeyId === st.storeyId)) unstackWindows(s);
}

/** Pohled okna zmizel (Zpět): ukáže se poslední půdorys z jeho záložek, jinak první pohled projektu. */
export function fallbackView(s: Session, w: WindowState): string {
  const plan = (w.tabs ?? []).filter((t) => t.kind === 'plan' && tabExists(s, t)).at(-1);
  return plan?.id ?? (Object.keys(s.model.views)[0] as string);
}

/** Jedno okno, nebo dvě vedle sebe (druhé začne se stejným pohledem a výřezem). */
export function setLayout(s: Session, n: 1 | 2) {
  stacks.delete(s);
  if (n === 2 && s.windows.length === 1) {
    const vp = Object.assign(new Viewport(), s.viewport);
    s.windows.push({ viewId: s.viewId, viewport: vp, tabs: [{ kind: 'plan', id: s.viewId }] });
  }
  if (n === 1 && s.windows.length > 1) {
    s.windows.splice(0, s.windows.length, s.windows[s.active] as WindowState);
    s.active = 0;
  }
  s.changed();
}

/** Udělá okno aktivním (klik do něj); jiné podlaží = zruší výběr. */
export function activate(s: Session, i: number) {
  blur3D(s);
  if (i === s.active || !s.windows[i]) return;
  // Jiné podlaží nástroj restartuje a pole zavře: rozepsané číslo se potvrdí dřív.
  confirmValueEdit(s);
  const storey = s.storeyId;
  s.active = i;
  s.menu = null;
  if (s.storeyId === storey) return s.changed();
  s.selection.clear();
  restartTool(s);
}

/**
 * Otevře pohled z Obsahu v okně, ve kterém se pracuje (princip Arditu). Pracuje-li se ve 3D okně, nahradí
 * ho okno půdorysu na stejném místě (vpravo, levé se nemění; samotné 3D se vrátí na jedno okno).
 */
export function openInActive(s: Session, viewId: string) {
  leave3D(s, viewId);
  showPlanTab(s, s.active, { kind: 'plan', id: viewId });
}

/** Pracuje-li se ve 3D okně, nahradí ho okno půdorysu na stejném místě (Obsah otevírá do něj). */
export function leave3D(s: Session, viewId: string) {
  if (!is3DFocused(s)) return;
  const { solo, tabs } = view3d(s);
  close3D(s);
  if (s.windows.length === 1 && !solo) {
    s.windows.push({ viewId, viewport: Object.assign(new Viewport(), s.viewport) });
  }
  activate(s, s.windows.length - 1);
  // Záložky 3D okna se vrátí oknu, které se na jeho místě znovu otevřelo.
  const w = s.windows[s.active];
  if (w) w.tabs = tabs;
}

/** Přepne pohled v daném okně (aktivní okno přes setView, jinak jen změní jeho pohled). */
export function setWindowView(s: Session, i: number, viewId: string) {
  showPlanTab(s, i, { kind: 'plan', id: viewId });
}
