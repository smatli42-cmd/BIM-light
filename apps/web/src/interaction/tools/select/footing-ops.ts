// Základový pas nástrojem Výběr (návrh základů 3.4, půdorys základů): klik vybere, tažení posune výběr společnou
// službou (selection.move) – pas pod stěnou mění jen odsazení osy, stěna stojí. Úchyty šířky a přesahu přijdou v Z2.
import { footingOutlines, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const FOOTING_OPS = {
  ids: (s: Session) => s.selection.of('footingIds'),
  select: (s: Session, id: Id) => s.selection.only('footingIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('footingIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { footingIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (m: Model, id: Id): Vec2[] => footingOutlines(m, id)[0] ?? [],
};
