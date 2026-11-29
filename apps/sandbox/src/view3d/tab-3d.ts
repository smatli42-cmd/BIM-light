// Tab ve 3D okně (skupiny-rozbor 19; jako v půdorysu a řezu): kandidáti pod kurzorem od nejbližšího – prvek
// ve skupině nabídne nejdřív skupinu –, Tab posune předvýběr (kandidát ve stavovém řádku), klik ho vybere.
import { PickCycle } from '../session/pick-cycle.ts';
import type { Session } from '../session/session.ts';
import type { Viewer } from './viewer.ts';

interface Tab3d {
  readonly cycle: PickCycle;
  at: { x: number; y: number } | null;
  viewer: Viewer | null;
}

const state = new WeakMap<Session, Tab3d>();

function of(s: Session): Tab3d {
  let t = state.get(s);
  if (!t) state.set(s, (t = { cycle: new PickCycle(s), at: null, viewer: null }));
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
  t.cycle.update(t.viewer.pickAll(t.at.x, t.at.y));
  return t.cycle.next();
}

/** Klik po Tabu vybere zvýrazněného kandidáta (Shift / Ctrl přidá); true = vybráno. */
export const click3DTabbed = (s: Session, toggle: boolean): boolean => of(s).cycle.click(toggle);
