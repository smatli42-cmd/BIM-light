// LED pásek do přihrádek najednou (průchod nábytkem 2026-12-27): každá dostane svůj pod horní desku, vše je jeden krok
// Zpět a výběr zůstane. Přihrádka, která ho už má, se přeskočí.
import { hasLed, laidSpaces, ledInSpace, type Cabinet, type GridPath } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { each } from '../cabinet-editor/editor-actions.ts';

export function ledSpaces(s: Session, c: Cabinet, paths: readonly GridPath[]) {
  const free = paths.filter((p) => {
    const at = ledInSpace(c, p);
    return at && !hasLed(c, at);
  });
  if (!free.length) return s.toast('LED pásek už tu je.');
  each(s, 'LED pásek do přihrádek', free, (path) => {
    const at = ledInSpace(c, path);
    if (at) s.run('cabinet.addFitting', { cabinetId: c.id, kind: 'led', ...at });
  });
}

export const allSpaces = (c: Cabinet): readonly GridPath[] => laidSpaces(c).spaces.map((x) => x.path);
