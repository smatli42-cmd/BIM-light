// Předloha Ostrůvek s LED: šest mír pro příští ostrůvek (panel Nový podhled i psaní u kurzoru) a jeho položení. Stav
// rozhraní mimo model; ostrůvek zakládá ceiling.createIsland, míry hotového mění ceiling.updateIsland.
import {
  BASE_LEVEL,
  ISLAND_DEFAULTS,
  islandProblem,
  islandRoom,
  type Id,
  type IslandSizes,
  type Vec2,
} from '@bim-light/core';
import { openLevel } from './ceiling-level.ts';
import { showCeiling } from './ceiling-state.ts';
import { openCeilingView, showTwoWindows } from './ceiling-view.ts';
import { oneStep } from './history.ts';
import type { Session } from './session.ts';

const sizes = new WeakMap<Session, IslandSizes>();

export const newIsland = (s: Session): IslandSizes => sizes.get(s) ?? ISLAND_DEFAULTS;

/** Změní míry příštího ostrůvku; číslo mimo meze se nezapíše. */
export function setNewIsland(s: Session, p: Partial<IslandSizes>): boolean {
  const next = { ...newIsland(s), ...p };
  const z =
    p.radius === undefined ? { ...next, radius: Math.min(next.radius, islandRoom(next).radius) } : next;
  const problem = islandProblem(z);
  if (problem) s.toast(problem, 'bad');
  else sizes.set(s, z);
  s.changed();
  return !problem;
}

/** Položí ostrůvek a hned ukáže pohled na strop, řez a jeho míry; všechno je jeden krok Zpět. */
export function placeIsland(s: Session, roomId: Id, center: Vec2): boolean {
  let done = false;
  oneStep(s, 'Ostrůvek s LED', () => {
    const r = s.run('ceiling.createIsland', { roomId, center, ...newIsland(s), status: s.options.newStatus });
    const id = r.ok ? r.created[0] : undefined;
    const ceilingId = id && (s.model.ceilings[id] ? id : hostOf(s, id));
    if (!id || !ceilingId) return;
    done = true;
    showCeiling(s, ceilingId);
    openLevel(s, ceilingId, id === ceilingId ? BASE_LEVEL : id);
    openCeilingView(s);
    showTwoWindows(s);
    s.toast('Ostrůvek s LED je hotový. Míry změníte v panelu.');
  });
  return done;
}

const hostOf = (s: Session, levelId: Id): Id | undefined =>
  Object.values(s.model.ceilings).find((c) => c.levels?.some((l) => l.id === levelId))?.id;
