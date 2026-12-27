// Velký pohled editoru skříně a sestavy si okno pamatuje, dokud má záložku: po návratu z Editoru 2D, z kusu sestavy
// nebo z jiné záložky se neskočí zpátky na Čelo.
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

const kept = new WeakMap<object, Map<string, unknown>>();

/** Pohledy zapamatované pro okno; zavřené záložky se zapomenou. */
function viewsOf(s: Session, win: number): Map<string, unknown> | null {
  const w = s.windows[win];
  if (!w) return null;
  let m = kept.get(w);
  if (!m) kept.set(w, (m = new Map()));
  return m;
}

export function useKeptView<K>(s: Session, win: number, id: string, first: K): [K, (k: K) => void] {
  const [view, setView] = useState<K>(() => (viewsOf(s, win)?.get(id) as K | undefined) ?? first);
  return [view, (k) => (viewsOf(s, win)?.set(id, k), setView(() => k))];
}

/** Zavřená záložka začne příště zase čelem. */
export const forgetView = (s: Session, win: number, id: string) => void viewsOf(s, win)?.delete(id);
