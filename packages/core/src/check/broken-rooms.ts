// Kontrola modelu: místnost, jejíž výpočet spadl (nález ze skutečného projektu, vydání 5 / 6a). Má 0 m² a v půdorysu
// nemá popis, ostatní místnosti nezruší; bez nálezu by si toho uživatel ani AI nemuseli všimnout.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRooms, roomProblem } from '../room/queries.ts';
import type { CheckIssue } from './walls.ts';

export function checkBrokenRooms(m: Model, storeyId?: Id): CheckIssue[] {
  return allRooms(m)
    .filter((r) => !storeyId || r.storeyId === storeyId)
    .flatMap((r) => {
      const why = roomProblem(m, r);
      if (why === null) return [];
      const name = [r.number, r.name].filter(Boolean).join(' ');
      return [
        {
          kind: 'roomBroken' as const,
          wallIds: [r.id],
          at: r.seed,
          message: `Místnost ${name} nejde spočítat, nemá plochu ani popis v půdorysu (${why})`,
        },
      ];
    });
}
