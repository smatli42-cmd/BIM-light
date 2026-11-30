// Dotaz pro AI (pokyn uživatele 2026-11-30): odkazové čáry razítek místností – uložené body i nakreslená
// čára v pohledu (začátek na okraji razítka závisí na měřítku a údajích razítka stylu).
import { S } from '../commands/schema.ts';
import { viewOf } from '../commands/lookup.ts';
import type { Vec2 } from '../geometry/index.ts';
import { roomGeometry } from '../room/geometry.ts';
import { leaderEnd } from '../room/leader.ts';
import { roomLeaderInView } from '../room/leader-view.ts';
import { stampCenter } from '../room/draw.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { defineQuery } from './types.ts';

const r1 = (p: Vec2) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });

export const roomTagLeaders = defineQuery<{ viewId: string }, unknown>({
  name: 'room.tagLeaders',
  label: 'Odkazové čáry popisek místností',
  description:
    'Pro místnosti na podlaží pohledu viewId: stampAt (střed razítka), stampInside (razítko v obrysu), ' +
    'leader = null (vypnutá) nebo { elbows (body lomu), end (konec), endAttached (konec = bod uvnitř), ' +
    'endInside (konec v obrysu), endMark (none / dot / arrow), points (nakreslená čára od okraje razítka) }. ' +
    'Úpravy: room.setTagLeader, room.moveTagLeaderPoint, room.addTagLeaderElbow, room.removeTagLeaderElbow.',
  group: 'Místnost',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    const view = viewOf(m, p.viewId);
    return Object.values(m.rooms)
      .filter((r) => r.storeyId === view.storeyId)
      .map((r) => {
        const outline = roomGeometry(m, r).outline;
        const inside = (q: Vec2) => outline.length > 2 && pointInPolygon(q, outline);
        const l = r.tagLeader;
        return {
          id: r.id,
          number: r.number,
          stampAt: r1(stampCenter(r)),
          stampInside: inside(stampCenter(r)),
          leader: l
            ? {
                elbows: l.elbows.map(r1),
                end: r1(leaderEnd(r, l)),
                endAttached: !l.end,
                endInside: inside(leaderEnd(r, l)),
                endMark: l.endMark ?? 'dot',
                points: (roomLeaderInView(m, view, r) ?? []).map(r1),
              }
            : null,
        };
      });
  },
});
