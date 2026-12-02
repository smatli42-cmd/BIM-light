// Zábradlí nástrojem Výběr (katalog-schodiste S3): klik k madlu vybere, tažení posune výběr společnou službou
// (volné úseky se posunou, hostované jdou za hostitelem). Úchopy na koncích trasy (připomínka uživatele
// 2026-12-02, Revit tažení konce): tažení prodlouží / zkrátí zábradlí i po schodišti a hraně desky
// (railing.setEnd).
import { railingGeometry, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

/** Začátek a konec trasy zábradlí v půdorysu (úchopy). */
export function railingEnds(m: Model, id: Id): Vec2[] {
  const r = m.railings[id];
  const g = r && railingGeometry(m, r);
  if (!g || typeof g === 'string') return [];
  const [a, b] = [g.path[0], g.path[g.path.length - 1]];
  return a && b
    ? [
        { x: a.x, y: a.y },
        { x: b.x, y: b.y },
      ]
    : [];
}

export const RAILING_OPS = {
  ids: (s: Session) => s.selection.railings,
  select: (s: Session, id: Id) => s.selection.set([], [], [], [], [], [], [], [], [], [], [], [], [id]),
  toggle: (s: Session, id: Id) => s.selection.toggleRailing(id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { railingIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) => {
    const p = { railingId: id, end: index === 0 ? 'start' : 'end', point: { x: point.x, y: point.y } };
    return preview ? s.editor.preview('railing.setEnd', p) : (s.run('railing.setEnd', p), null);
  },
  outline: (m: Model, id: Id): Vec2[] => railingEnds(m, id),
};

/** Úchopy konců jediného vybraného zábradlí (v px obrazovky). */
export function railingGripViews(s: Session) {
  const id = s.selection.singleRailing;
  if (!id) return null;
  return railingEnds(s.model, id).map((q, index) => ({
    kind: 'railing' as const,
    id,
    index,
    end: 'vertex' as const,
    at: s.viewport.toScreen(q),
  }));
}
