// Sada okna, ve kterém se pracuje (rozhodnutí uživatele 2027-01-01, koncepce rozhraní 4: „nahoře vždy vidět
// aktuální sadu, na kterou se koukám“): 3D pohled, řez a pohled na fasádu, výkres obkladu, situace, uložený pohled,
// jinak pracovní okno podlaží. Okno bez sady (výkaz, výkres, editor) = null. Jedno místo pro lištu i info box.
import type { GraphicView, Id } from '@bim-light/core';
import { active3d, is3DFocused } from '../view3d/state.ts';
import { windowRoomElevation, windowSection, windowSite } from './section-windows.ts';
import type { Session } from './session.ts';
import { switchSet } from './sets.ts';
import { currentTab } from './tabs.ts';

export interface WindowSet {
  readonly kind: 'working' | 'view' | 'section' | 'roomElevation' | '3d';
  readonly view: GraphicView & { readonly id: Id };
  /** Co okno ukazuje („uložený pohled Přízemí“) – do bubliny lišty. */
  readonly what: string;
  /** Změní sadu jen tohoto okna. */
  readonly pick: (styleId: Id) => void;
}

type Target = Omit<WindowSet, 'pick'> & { readonly run: (styleId: Id) => unknown };

/** Stejná sada znovu nic nedělá: příkaz by zrušil místní úpravy pohledu. */
const target = ({ run, ...t }: Target): WindowSet => ({
  ...t,
  pick: (styleId) => {
    if (styleId !== t.view.styleId) run(styleId);
  },
});

/** Sada aktivního okna; null = okno sadu nemá. */
export function windowSet(s: Session): WindowSet | null {
  if (is3DFocused(s)) {
    const v = active3d(s);
    const run = (styleId: Id) => s.run('view3d.setStyle', { viewId: v.id, styleId });
    return target({ kind: '3d', view: v, what: `3D pohled ${v.name}`, run });
  }
  const sec = windowSection(s, s.active);
  if (sec) {
    const run = (styleId: Id) => s.run('section.update', { sectionId: sec.id, styleId });
    return target({ kind: 'section', view: sec, what: sec.name, run });
  }
  const e = windowRoomElevation(s, s.active);
  if (e) {
    const run = (styleId: Id) => s.run('roomElevation.update', { roomElevationId: e.id, styleId });
    return target({ kind: 'roomElevation', view: e, what: `výkres obkladu ${e.name}`, run });
  }
  const site = windowSite(s, s.active);
  const w = s.windows[s.active];
  if (!site && w && currentTab(s, w).kind !== 'plan') return null;
  const v = site ?? s.view;
  if (!v.saved && !site) {
    const storey = s.model.storeys[v.storeyId]?.name ?? '';
    return { kind: 'working', view: v, what: `pracovní okno ${storey}`, pick: (id) => switchSet(s, id) };
  }
  const run = (styleId: Id) => s.run('view.setStyle', { viewId: v.id, styleId });
  return target({ kind: 'view', view: v, what: `uložený pohled ${v.name}`, run });
}
