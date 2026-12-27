// Stěna místnosti za sestavou (průchod nábytkem 2026-12-27, bod 4): jen když je jedna; AI ji dostane dotazem.
import { expect, it } from 'vitest';
import { must, room, start } from '../ai/scenario-helpers.ts';
import type { WallBehind } from './wall-behind.ts';

const P = 'průchod nábytkem 2026-12-27 / výkres obkladu 4';

/** Místnost 6 × 4 m a v ní linka; `y` = bod vložení, čelo míří dolů. */
function kitchen(y: number, width = 2400) {
  const c = start();
  const walls = room(c);
  const { storeyId } = c;
  const [roomId] = c.ai.call<string[]>('room.create', { storeyId, point: { x: 5500, y: 300 } });
  const [id] = c.ai.call<string[]>('assembly.createRow', {
    kind: 'kitchen',
    storeyId,
    point: { x: 1500, y },
    width,
  });
  const wall = () =>
    must(c.ai.call<{ wallBehind: WallBehind | null }[]>('assembly.list', { assemblyId: id })[0]).wallBehind;
  return { c, walls, roomId, id, wall };
}

it(`${P}: linka zády ke stěně zná její líc v místnosti a AI podle něj založí výkres obkladu`, () => {
  const t = kitchen(3300);
  const w = must(t.wall());
  expect(w).toMatchObject({ roomId: t.roomId, wallId: t.walls[1] });
  expect(t.c.ai.call<string[]>('roomElevation.create', { ...w })).toHaveLength(1);
});

it(`${P}: linka uprostřed místnosti, s kusem u jiné stěny a bez místnosti jednu stěnu nemá`, () => {
  expect(kitchen(1000).wall()).toBeNull();
  const t = kitchen(3300, 1800);
  const { storeyId } = t.c;
  const size = { width: 600, height: 850, depth: 560, angle: 90 };
  const [extra] = t.c.ai.call<string[]>('cabinet.create', { storeyId, point: { x: 5300, y: 2000 }, ...size });
  t.c.ai.call('assembly.addMember', { assemblyId: t.id, memberIds: [extra] });
  expect(t.wall()).toBeNull();
  const u = kitchen(3300);
  expect(u.wall()).not.toBeNull();
  u.c.ai.call('room.delete', { roomIds: [u.roomId] });
  expect(u.wall()).toBeNull();
});
