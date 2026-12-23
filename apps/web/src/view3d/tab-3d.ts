// Tab ve 3D okně (skupiny-rozbor 19; jako v půdorysu a řezu): kandidáti pod kurzorem od nejbližšího – prvek
// ve skupině nabídne nejdřív skupinu –, Tab posune předvýběr (kandidát ve stavovém řádku), klik ho vybere.
// S nástrojem Trám (metody klikem na prvky ve 3D, připomínka uživatele 2026-11-29) jen prvky, které krok
// čeká (přednost má jeho role), a klik zvýrazněného kandidáta použije. Karta prvku ukazuje kandidáta Tabu
// hned i s pořadím, Shift+Tab zpět, pohyb myší Tab zruší (připomínka uživatele 2026-11-30).
import type { Id, Vec2 } from '@bim-light/core';
import { PickCycle, type CycleCard } from '../session/pick-cycle.ts';
import type { Session } from '../session/session.ts';
import { candidates3D } from './beam-3d.ts';
import { pickHits } from './pick-hits.ts';
import type { Viewer } from './viewer.ts';

interface Tab3d {
  readonly cycle: PickCycle;
  readonly tool: PickCycle;
  at: { x: number; y: number } | null;
  /** Kde kurzor stál při Tabu (pohyb dál než 4 px kandidáta zruší). */
  tabAt: { x: number; y: number } | null;
  viewer: Viewer | null;
}

const state = new WeakMap<Session, Tab3d>();

function of(s: Session): Tab3d {
  let t = state.get(s);
  if (!t) {
    const tool = new PickCycle(s, { single: true, verb: 'klik použije' });
    state.set(s, (t = { cycle: new PickCycle(s), tool, at: null, tabAt: null, viewer: null }));
  }
  return t;
}

/** Poloha kurzoru nad 3D oknem (Tab počítá kandidáty až na stisk); true = pohyb zrušil kandidáta Tabu. */
export function track3D(s: Session, viewer: Viewer, at: { x: number; y: number }): boolean {
  const t = of(s);
  t.viewer = viewer;
  t.at = at;
  const from = t.tabAt;
  if (!from || Math.hypot(at.x - from.x, at.y - from.y) <= 4) return false;
  t.tabAt = null;
  t.cycle.reset();
  t.tool.reset();
  return true;
}

/** Tab ve 3D: další kandidát pod kurzorem (`back` = Shift+Tab); false = není z čeho vybírat. */
export function tab3D(s: Session, back = false): boolean {
  const t = of(s);
  if (!t.viewer || !t.at) return false;
  const c = s.tool.id === 'beam' || s.tool.id === 'join' ? t.tool : t.cycle;
  const ids =
    s.tool.id === 'beam'
      ? candidates3D(s, pickHits(t.viewer, t.at.x, t.at.y))
      : t.viewer.pickAll(t.at.x, t.at.y);
  c.update(ids);
  if (!c.next(back)) return false;
  t.tabAt = { ...t.at };
  return true;
}

/** Karta prvku po Tabu: kandidát, pořadí a místo kurzoru (px v 3D okně); bez Tabu null. */
export function tab3DCard(s: Session): (CycleCard & { at: Vec2 }) | null {
  const t = of(s);
  const c = t.tool.card ?? t.cycle.card;
  return c && t.tabAt ? { ...c, at: t.tabAt } : null;
}

/** Klik po Tabu vybere zvýrazněného kandidáta (Shift / Ctrl přidá); true = vybráno. */
export const click3DTabbed = (s: Session, toggle: boolean): boolean => of(s).cycle.click(toggle);

/** Nástroje Trám a Spojit: kandidát zvolený Tabem (a zrušení Tabu), jinak null. */
export function tool3DTabbed(s: Session): Id | null {
  const c = of(s).tool;
  const id = c.tabbed ? (c.current?.id ?? null) : null;
  c.reset();
  return id;
}
