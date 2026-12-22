// Vpusť ploché střechy nástrojem Výběr (Dočasné kóty dalších prvků 1): klik do značky vybere, tažení posune
// společnou službou (selection.move) – mimo desku ji jádro nepustí.
import { drainsAt, type Id, type Vec2 } from '@bim-light/core';
import { isPicked } from '../../../session/selection.ts';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';

export const DRAIN_OPS = {
  ids: (s: Session) => s.selection.of('drainIds'),
  select: (s: Session, id: Id) => s.selection.only('drainIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('drainIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { drainIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (): Vec2[] => [],
};

/** Vpusť pod kurzorem (klik do značky). */
export function drainUnder(s: Session, p: PointerInfo): Id | null {
  if (s.screen.isolate || !s.filter.slabs || !isPicked('drainIds')) return null;
  return drainsAt(s.model, s.view, p.world, s.viewport.px(2))[0] ?? null;
}
