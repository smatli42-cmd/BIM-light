// Značka 2D nástrojem Výběr (návrh Značky 2D, Z1): klik do obdélníku kolem kresby vybere, tažení posune
// společnou službou (selection.move); obrys = ten obdélník, úchopy jen přichycení.
import { symbolBounds, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const SYMBOL_OPS = {
  ids: (s: Session) => s.selection.of('symbolIds'),
  select: (s: Session, id: Id) => s.selection.only('symbolIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('symbolIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { symbolIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (m: Model, id: Id): Vec2[] => {
    const it = m.symbols[id];
    const view = Object.values(m.views).find(
      (v) => v.storeyId === (it?.owner.kind === 'storey' ? it.owner.storeyId : ''),
    );
    const b = it ? symbolBounds(m, it, view?.scale ?? 100) : null;
    return b ? [b.min, { x: b.max.x, y: b.min.y }, b.max, { x: b.min.x, y: b.max.y }] : [];
  },
};
