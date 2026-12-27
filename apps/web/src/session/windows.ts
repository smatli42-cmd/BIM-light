// Okna vedle sebe (koncepce rozhraní, části 2 E a G): rozvržení a aktivní okno. Nástroje, Obsah
// a spodní lišta pracují s aktivním oknem; neaktivní okno jen kreslí svůj pohled.
import { Viewport } from '../canvas/viewport.ts';
import { STACK_SPLIT, type WindowState } from './screen.ts';
import type { Session } from './session.ts';
import { blur3D, close3D, is3DFocused, view3d } from '../view3d/state.ts';
import { showPlanTab, tabExists } from './tabs.ts';
import { confirmValueEdit } from './confirm-edit.ts';
import { restartTool } from './history.ts';

/** Okna pod sebou (Dvě okna podhledu); `had` = kolik oken bylo vedle sebe předtím. */
const stacks = new WeakMap<Session, { readonly had: number }>();

/** Jsou okna pod sebou? S 3D oknem navíc se skládají vedle sebe jako vždy. */
export const isStacked = (s: Session): boolean => stacks.has(s) && s.windows.length === 2 && !view3d(s).open;

/** Okno, ve kterém se pracuje, nahoru a druhé pod něj; co v oknech bylo, zůstane v záložkách. */
export function stackWindows(s: Session) {
  if (isStacked(s)) return;
  const had = s.windows.length;
  const { width, height } = s.viewport;
  if (had === 1) {
    // Výkres se zúží na horní část okna, střed kresby zůstane uprostřed.
    s.viewport.resize(width, height * STACK_SPLIT);
    setLayout(s, 2);
  }
  if (s.active !== 0) {
    s.windows.reverse();
    s.active = 0;
  }
  stacks.set(s, { had });
  s.changed();
}

/** Zpět na rozvržení, které bylo před Dvěma okny. */
export function unstackWindows(s: Session) {
  const had = stacks.get(s)?.had ?? 1;
  stacks.delete(s);
  if (had === 1) {
    s.active = 0;
    return setLayout(s, 1);
  }
  s.changed();
}

/** Po každé změně modelu: podhled zmizel (Zpět, smazání), spodní okno s řezem nemá co ukázat. */
export function checkStack(s: Session) {
  if (stacks.has(s) && !Object.values(s.model.ceilings).some((c) => c.storeyId === s.storeyId))
    unstackWindows(s);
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
