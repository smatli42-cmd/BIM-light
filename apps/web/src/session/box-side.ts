// Strany kaslíku v panelu a na výkrese: Vlevo a Vpravo podle otevřeného řezu a strana, jejíž pole je pod myší nebo se
// upravuje. Jen zobrazení; model a příkazy mají strany dál podle osy trámu.
import {
  boxSidePlates,
  facePoint,
  sectionFrame,
  sidesInSection,
  solvedBox,
  type BoxPlate,
  type BoxSideKey,
  type BoxSolved,
  type Vec3,
} from '@bim-light/core';
import { activeSectionId } from './section-windows.ts';
import type { Session } from './session.ts';

/**
 * Strany v pořadí, jak jsou vidět v otevřeném řezu (první = vlevo na obrazovce). Null = platí osa trámu: řez otevřený
 * není, jde podél kaslíku, nebo vybrané kaslíky vedou opačně.
 */
export function seenSides(
  s: Session,
  list: readonly BoxSolved[],
): readonly ['left' | 'right', 'left' | 'right'] | null {
  const section = s.model.sections[activeSectionId(s) ?? ''];
  if (!section) return null;
  const frame = sectionFrame({ points: section.points, direction: section.direction, depth: null });
  const [first, ...rest] = list.map((b) => sidesInSection(b, frame));
  if (first === undefined || first === null || rest.some((x) => x !== first)) return null;
  return first ? ['left', 'right'] : ['right', 'left'];
}

type Why = 'hover' | 'focus';
const hot = new WeakMap<Session, Partial<Record<Why, BoxSideKey>>>();

/** Strana pod myší má přednost před stranou, jejíž pole se právě upravuje. */
export const hotSide = (s: Session): BoxSideKey | null => hot.get(s)?.hover ?? hot.get(s)?.focus ?? null;

/** Strana, jejíž pole se upravuje. */
export const hotFocus = (s: Session): BoxSideKey | null => hot.get(s)?.focus ?? null;

export function setHotSide(s: Session, why: Why, side: BoxSideKey | null) {
  const { [why]: old, ...rest } = hot.get(s) ?? {};
  if ((old ?? null) === side) return;
  hot.set(s, side ? { ...rest, [why]: side } : rest);
  s.changed();
}

/** Plochy zvýrazněné strany vybraných kaslíků. */
export function hotPlates(s: Session): BoxPlate[] {
  const side = hotSide(s);
  if (!side) return [];
  return s.selection.of('beamBoxIds').flatMap((id) => {
    const b = solvedBox(s.model, id);
    return b ? boxSidePlates(b, side) : [];
  });
}

/** Obrysy zvýrazněných ploch v prostoru. */
export const hotRings = (s: Session): Vec3[][] =>
  hotPlates(s).flatMap((p) => p.region.map((r) => r.outer.map((q) => facePoint(p, q))));
