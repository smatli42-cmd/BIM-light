// Elektro prvek nástrojem Výběr (návrh elektro K2 3.4, E2a): klik do značky vybere,
// tažení posune výběr společnou službou (selection.move – prvek na stěně jede po stěně), mezerník přehodí
// stranu stěny (dvojitá šipka z Arditu). Úchopy značky, rámečku a délky přijdou v dalších etapách.
import { electroAt, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';

export const ELECTRO_OPS = {
  ids: (s: Session) => s.selection.of('electroIds'),
  select: (s: Session, id: Id) => s.selection.only('electroIds', [id]),
  toggle: (s: Session, id: Id) => s.selection.toggle('electroIds', id),
  move: (s: Session, ids: Id[], v: Vec2, preview: boolean) => {
    const p = { electroIds: ids, vector: { x: v.x, y: v.y, z: 0 } };
    return preview ? s.editor.preview('selection.move', p) : (s.run('selection.move', p), null);
  },
  vertex: () => null,
  outline: (): Vec2[] => [],
};

/** Elektro prvek pod kurzorem (klik do značky). */
export function electroUnder(s: Session, p: PointerInfo): Id | null {
  if (s.screen.isolate) return null;
  return electroAt(s.model, s.view, p.world, s.viewport.px(2))[0] ?? null;
}

/** Zařízení v podhledu pod kurzorem. */
export function fixtureUnder(s: Session, p: PointerInfo): Id | null {
  const id = electroUnder(s, p);
  return id && s.model.electroElements[id]?.inCeiling ? id : null;
}

/** Mezerník u jednoho vybraného prvku na stěně: přehodit stranu stěny; false = nic. */
export function flipElectro(s: Session): boolean {
  const ids = s.selection.of('electroIds');
  const el = ids.length === 1 && ids[0] ? s.model.electroElements[ids[0]] : undefined;
  if (el?.host.kind !== 'wall') return false;
  s.run('electro.update', { elementId: el.id, side: el.host.side === 'ref' ? 'opp' : 'ref' });
  return true;
}
