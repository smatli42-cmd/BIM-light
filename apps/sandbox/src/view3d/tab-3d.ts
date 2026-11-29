// Tab ve 3D okně (skupiny-rozbor 19; jako v půdorysu a řezu): kandidáti pod kurzorem od nejbližšího – prvek
// ve skupině nabídne nejdřív skupinu –, Tab posune předvýběr (kandidát ve stavovém řádku), klik ho vybere.
// S nástrojem Trám (pásek, kleština, výměna ve 3D, připomínka uživatele 2026-11-29) jen trámy, přednost má
// role, kterou krok čeká, a klik zvýrazněného kandidáta použije.
import type { Id } from '@bim-light/core';
import { PickCycle } from '../session/pick-cycle.ts';
import type { Session } from '../session/session.ts';
import { beamCandidates3D } from './beam-3d.ts';
import { pickHits } from './pick-hits.ts';
import type { Viewer } from './viewer.ts';

interface Tab3d {
  readonly cycle: PickCycle;
  readonly tool: PickCycle;
  at: { x: number; y: number } | null;
  viewer: Viewer | null;
}

const state = new WeakMap<Session, Tab3d>();

function of(s: Session): Tab3d {
  let t = state.get(s);
  if (!t) {
    const tool = new PickCycle(s, { single: true, verb: 'klik použije' });
    state.set(s, (t = { cycle: new PickCycle(s), tool, at: null, viewer: null }));
  }
  return t;
}

/** Poloha kurzoru nad 3D oknem (Tab počítá kandidáty až na stisk). */
export function track3D(s: Session, viewer: Viewer, at: { x: number; y: number }) {
  const t = of(s);
  t.viewer = viewer;
  t.at = at;
}

/** Tab ve 3D: další kandidát pod kurzorem; false = není z čeho vybírat. */
export function tab3D(s: Session): boolean {
  const t = of(s);
  if (!t.viewer || !t.at) return false;
  if (s.tool.id === 'beam') {
    t.tool.update(beamCandidates3D(s, pickHits(t.viewer, t.at.x, t.at.y)));
    return t.tool.next();
  }
  t.cycle.update(t.viewer.pickAll(t.at.x, t.at.y));
  return t.cycle.next();
}

/** Klik po Tabu vybere zvýrazněného kandidáta (Shift / Ctrl přidá); true = vybráno. */
export const click3DTabbed = (s: Session, toggle: boolean): boolean => of(s).cycle.click(toggle);

/** Nástroj Trám: kandidát zvolený Tabem (a zrušení Tabu), jinak null. */
export function tool3DTabbed(s: Session): Id | null {
  const c = of(s).tool;
  const id = c.tabbed ? (c.current?.id ?? null) : null;
  c.reset();
  return id;
}
