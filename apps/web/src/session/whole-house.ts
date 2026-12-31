// Okno Celý dům (návrhy 30. 12., B2): je-li otevřené a jestli dům otáčí, nebo posouvá.
import type { Session } from './session.ts';

export type WholeHouseMode = 'turn' | 'move';

const open = new WeakMap<Session, WholeHouseMode>();

export const wholeHouse = (s: Session): WholeHouseMode | null => open.get(s) ?? null;

export function openWholeHouse(s: Session, mode: WholeHouseMode) {
  open.set(s, mode);
  s.changed();
}

export function closeWholeHouse(s: Session) {
  open.delete(s);
  s.changed();
}
