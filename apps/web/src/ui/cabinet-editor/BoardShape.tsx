// Profily hran dílce (atyp A3b): nabídka z knihovny profilů a zápis profilu hrany příkazem z registru.
import { PROFILE_TEMPLATES, type Board, type Cabinet } from '@bim-light/core';
import { profileParam, TEMPLATE_KEY } from '../../session/board-shape.ts';
import type { Session } from '../../session/session.ts';

/** Profily projektu a šablony, které projekt ještě nemá (prefix klíče = šablona). */
export function profileItems(s: Session, templates: readonly string[]): [string, string][] {
  const own = Object.values(s.model.profiles).map((p) => [p.id, p.name] as [string, string]);
  const used = new Set(Object.values(s.model.profiles).map((p) => p.source?.itemId));
  const add = PROFILE_TEMPLATES.filter((t) => templates.includes(t.key) && !used.has(t.key)).map(
    (t) => [`${TEMPLATE_KEY}${t.key}`, `${t.name} (šablona)`] as [string, string],
  );
  return [...own, ...add];
}

export function setEdge(s: Session, c: Cabinet, b: Board, edge: number, key: string) {
  const profile = key ? profileParam(key) : { profileId: null };
  s.run('cabinet.setEdgeProfile', { cabinetId: c.id, boardId: b.id, edge, ...profile });
}
