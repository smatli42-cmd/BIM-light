// Zábradlí nástrojem Výběr (katalog-schodiste S3): klik k madlu vybere, tažení posune výběr společnou službou
// (volné úseky se posunou, hostované jdou za hostitelem). Úchopy trasy zatím nejsou (Otevřené).
import type { Id, Model, Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const RAILING_OPS = {
  ids: (s: Session) => s.selection.railings,
  select: (s: Session, id: Id) => s.selection.set([], [], [], [], [], [], [], [], [], [], [], [], [id]),
  toggle: (s: Session, id: Id) => s.selection.toggleRailing(id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { railingIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (_m: Model, _id: Id): Vec2[] => [],
};
