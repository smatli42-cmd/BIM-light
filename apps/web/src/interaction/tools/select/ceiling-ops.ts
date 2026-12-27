// Podhled nástrojem Výběr (docs/navrh-podhledy.md P1): v půdorysu se dá chytit za volný okraj vlastního obrysu, rohy
// obrysu jdou táhnout (ceiling.setOutline). Podhled vázaný na místnost se posouvá jen se stěnami.
import { ceilingOutlines, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { SlabGripView } from '../../hits.ts';
import { levelGripViews, reshaped } from './level-ops.ts';

const ownPoints = (m: Model, id: Id): readonly Vec2[] => {
  const o = m.ceilings[id]?.outline;
  return o?.kind === 'own' ? o.points : [];
};

export const CEILING_OPS = {
  ids: (s: Session) => s.selection.of('ceilingIds'),
  select: (s: Session, id: Id) => s.selection.only('ceilingIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('ceilingIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { ceilingIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean) => {
    const o = s.model.ceilings[id]?.outline;
    const arcs = o?.kind === 'own' && !!o.bulges;
    const own = ownPoints(s.model, id);
    const points = arcs ? own.map((q, i) => (i === index ? point : q)) : reshaped(own, index, point);
    const p = { ceilingId: id, points, ...(o?.kind === 'own' && o.bulges && { bulges: o.bulges }) };
    return preview ? s.editor.preview('ceiling.setOutline', p) : (s.run('ceiling.setOutline', p), null);
  },
  outline: (m: Model, id: Id): readonly Vec2[] => {
    const own = ownPoints(m, id);
    return own.length ? own : (ceilingOutlines(m, id)[0] ?? []);
  },
};

/** Zlom menší než tohle je oblouk rozložený na tětivy, ne roh (stupně). */
const CORNER = 8;

function isCorner(o: readonly Vec2[], i: number): boolean {
  const n = o.length;
  const [a, b, c] = [o[(i - 1 + n) % n], o[i], o[(i + 1) % n]] as [Vec2, Vec2, Vec2];
  const turn = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > (CORNER * Math.PI) / 180;
}

/** Rohy otevřené úrovně, jinak vlastního obrysu jediného vybraného podhledu; null = podhled vybraný není. */
export function ceilingGripViews(s: Session): SlabGripView[] | null {
  const id = s.selection.sole('ceilingIds');
  if (!id) return null;
  const level = levelGripViews(s, isCorner);
  if (level) return level;
  const o = ownPoints(s.model, id);
  return o.flatMap((q, index) =>
    isCorner(o, index)
      ? [{ kind: 'ceiling' as const, id, index, end: 'vertex' as const, at: s.viewport.toScreen(q) }]
      : [],
  );
}
