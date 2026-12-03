// Pozná, že pohyb myši změnil jen kurzor a vnitřní stav nástroje (revize 58-1). Nástroj při pohybu myši
// obvykle mění jen svůj náhled; někdy ale změní i stav sezení (výběr, paletu, hlášku, model) – pak se musí
// překreslit i panely. Proto se před pohybem a po něm porovná otisk stavu sezení: počet oznámení „stav“,
// model, výběr a všechna pole sezení kromě kurzoru. Cokoli jiného než shoda = oznámení „stav“.
import type { Session } from '../session/session.ts';

/** Otisk výběru: seznamy se při změně nahrazují nebo mění délku. */
function selectionStamp(s: Session): unknown[] {
  return Object.values(s.selection).flatMap((v) => (Array.isArray(v) ? [v, v.length] : [v]));
}

function stamp(s: Session): unknown[] {
  const fields = Object.entries(s)
    .filter(([k]) => k !== 'cursor')
    .map(([, v]) => v);
  const windows = s.windows.flatMap((w) => [w, w.viewId, w.tabs]);
  return [s.changes.states, s.model, s.active, ...fields, ...windows, ...selectionStamp(s)];
}

/** Provede `fn` (pohyb myši v nástroji) a vrátí true, když při tom stav sezení zůstal beze změny. */
export function cursorOnly(s: Session, fn: () => void): boolean {
  const before = stamp(s);
  fn();
  const after = stamp(s);
  return before.length === after.length && before.every((v, i) => v === after[i]);
}
