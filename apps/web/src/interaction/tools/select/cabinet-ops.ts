// Skříň nástrojem Výběr (nábytek N1a): klik do půdorysu skříně vybere, tažení posune výběr společnou službou
// (selection.move). Úchopy dílců a rozměrů přijdou v N1b.
import { cabinetFootprint, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

export const CABINET_OPS = {
  ids: (s: Session) => s.selection.of('cabinetIds'),
  select: (s: Session, id: Id) => s.selection.only('cabinetIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('cabinetIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { cabinetIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  // Bez úchopů obrysu (N1b) – bod obrysu se netáhne.
  vertex: () => null,
  outline: (m: Model, id: Id): Vec2[] => {
    const c = m.cabinets[id];
    return c ? cabinetFootprint(m, c) : [];
  },
};
