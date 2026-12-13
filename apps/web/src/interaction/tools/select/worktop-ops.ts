// Pracovní deska nástrojem Výběr (E4e): klik na hranu desky nebo do přesahu vybere, tažení posune výběr
// společnou službou (selection.move – deska posune své skříňky); úchopy = rohy obrysu (jen přichycení).
import { worktopOutlines, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const WORKTOP_OPS = {
  ids: (s: Session) => s.selection.of('worktopIds'),
  select: (s: Session, id: Id) => s.selection.only('worktopIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('worktopIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { worktopIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (m: Model, id: Id): Vec2[] => {
    const w = m.worktops[id];
    return w ? (worktopOutlines(m, w)[0] ?? []) : [];
  },
};
