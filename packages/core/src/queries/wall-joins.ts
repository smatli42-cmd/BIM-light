// Dotaz pro AI na volbu napojení konců stěn (hlášení uživatele 2026-11-29): styl každého konce, s kterou
// stěnou se potká a jaké volby tam jdou (wall.setJoinStyle).
import { S } from '../commands/schema.ts';
import type { PathEnd } from '../geometry/index.ts';
import { endJoinInfo } from '../junction/join-style.ts';
import type { Model } from '../model/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { defineQuery } from './types.ts';

function endRow(m: Model, w: Wall, end: PathEnd, join: string) {
  const i = endJoinInfo(m, w.id, end);
  return { join, style: i.style, otherWallId: i.otherWallId, allowed: i.allowed };
}

export const wallJoinStyles = defineQuery<{ storeyId?: string; wallIds?: string[] }, unknown>({
  name: 'wall.joinStyles',
  label: 'Napojení konců stěn',
  description:
    'Pro každou stěnu a její začátek / konec: druh konce (join: free, corner, tee, straight, multiple), ' +
    'zvolené napojení (style: auto, miter = pokos, butt = na tupo – druhá průběžná, through = průběžně, ' +
    'none = bez napojení), druhá stěna rohu (otherWallId) a povolené volby (allowed) pro wall.setJoinStyle.',
  group: 'Stěna',
  params: S.object({ storeyId: S.id, wallIds: { type: 'array', items: S.id } }, []),
  run: (m, p) =>
    allWalls(m)
      .filter((w) => (!p.storeyId || w.storeyId === p.storeyId) && (!p.wallIds || p.wallIds.includes(w.id)))
      .map((w) => {
        const g = wallGeometry(m, w);
        return {
          wallId: w.id,
          start: endRow(m, w, 'start', g.cuts.start.join),
          end: endRow(m, w, 'end', g.cuts.end.join),
        };
      }),
});
