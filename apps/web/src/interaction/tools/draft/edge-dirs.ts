// Směry hran pro polární sledování nástrojů 2D kresby (připomínka uživatele 2026-12-01: pomocné čáry jako
// u Stěny): líce stěn, obrysy desek a úseky 2D kresby podlaží – kreslí se rovnoběžně a kolmo k nim.
// Spočítá se jednou pro model a podlaží (výkon při pohybu myši).
import { snapDrafts, snapEdgeDirs, snapOutlines, type Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';

let last: { model: Model; storeyId: string; dirs: number[] } | null = null;

export function draftEdgeDirs(s: Session): number[] {
  if (last?.model === s.model && last.storeyId === s.storeyId) return last.dirs;
  const drafts = snapDrafts(s.model, { kind: 'storey', storeyId: s.storeyId });
  const lines = drafts.flatMap((d) => d.segments.filter((g) => g.kind === 'line'));
  const outlines = [
    ...snapOutlines(s.model, s.storeyId),
    ...lines.map((g) => ({ outline: 'slab' as const, ownerId: '', points: [g.start, g.end] })),
  ];
  const dirs = snapEdgeDirs(s.geometry(), outlines);
  last = { model: s.model, storeyId: s.storeyId, dirs };
  return dirs;
}
