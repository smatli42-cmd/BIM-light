// Tloušťky nové lichoběžníkové stěny z info boxu nástroje Stěna (STAV-steny-tvar). Pamatují se na sezení;
// null = podle typu (začátek o 150 mm tlustší než typ, konec jako typ – jako výchozí klín v Archicadu).
import { bandAt, bandThickness, DEFAULT_CUT_HEIGHT } from '@bim-light/core';
import type { Session } from './session.ts';

export interface NewWallTaper {
  start: number | null;
  end: number | null;
}

const state = new WeakMap<Session, NewWallTaper>();

export function newWallTaper(s: Session): NewWallTaper {
  let t = state.get(s);
  if (!t) {
    t = { start: null, end: null };
    state.set(s, t);
  }
  return t;
}

/** Celkové tloušťky nové lichoběžníkové stěny (mm). */
export function taperThicknesses(s: Session): { start: number; end: number } {
  const type = s.model.wallTypes[s.wallTypeId];
  const t = type ? bandThickness(bandAt(type, DEFAULT_CUT_HEIGHT)) : 300;
  const v = newWallTaper(s);
  return { start: v.start ?? t + 150, end: v.end ?? t };
}

/** Parametry wall.create pro metodu Lichoběžníková (jinak nic). */
export function newTaperParams(s: Session): { thicknessStart?: number; thicknessEnd?: number } {
  if (s.wallMethod !== 'taper') return {};
  const t = taperThicknesses(s);
  return { thicknessStart: t.start, thicknessEnd: t.end };
}
