// Nika ve stěně koupelny pro ukázky (připomínka uživatele 2026-12-07 / D): střed niky zadaný po líci místnosti
// (u od začátku líce panelu výkresu obkladu), aby ležela v obkladu sprchy. Data vymyšlená.
import { surfacePoint } from '../covering/frame.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import type { Id } from '../ids/index.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import type { SampleContext } from './types.ts';

/** Nika 600 × 400, hloubka 100, parapet 1 000 ve stěně `index` (A = 0) se středem v `u` po líci. */
export function showerNiche(c: SampleContext, roomId: Id, index: number, u: number): void {
  const room = c.model.rooms[roomId];
  const p = room && elevationPanels(c.model, room, null, 25).filter((x) => x.wallId)[index];
  if (!room || !p?.wallId || (p.side !== 'ref' && p.side !== 'opp')) return;
  const s = roomSurfaces(c.model, room).find(
    (x) => x.place === 'wall' && x.wallId === p.wallId && x.side === p.side,
  );
  if (!s) return;
  const at = surfacePoint(s.frame, { x: u, y: 0 });
  c.run('opening.create', {
    wallId: p.wallId,
    center: { x: at.x, y: at.y },
    width: 600,
    height: 400,
    sill: 1000,
    kind: 'niche',
    depth: 100,
    side: p.side,
  });
}
