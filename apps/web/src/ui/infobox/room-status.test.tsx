// Stav hotové místnosti jde změnit v info boxu (zkušební stavby 2026-12-29, nález 2-5): místnost, která přestavbou
// zanikne, se jinak v novém stavu kreslí přes novou.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

installPanelDom();
const { SelectedRoomsInfo } = await import('./RoomInfo.tsx');

describe('zkušební stavby 2-5: stav místnosti v info boxu', () => {
  it('platí pro všechny vybrané místnosti a vrátí ho jedno Zpět', () => {
    const s = new Session();
    const walls = { storeyId: s.storeyId, typeId: s.wallTypeId };
    s.run('wall.rectangle', { ...walls, a: { x: 0, y: 0 }, b: { x: 4000, y: 4000 } });
    s.run('wall.rectangle', { ...walls, a: { x: 9000, y: 0 }, b: { x: 13000, y: 4000 } });
    const ids = [2000, 11000].map((x) =>
      make(s, 'room.create', { storeyId: s.storeyId, point: { x, y: 2000 }, status: 'existing' }),
    ) as Id[];
    s.selection.only('roomIds', ids);
    const before = s.model;
    const p = panel(() => <SelectedRoomsInfo s={s} />);
    p.pick('room-status', 'demolished');
    expect(ids.map((id) => s.model.rooms[id]?.status)).toEqual(['demolished', 'demolished']);
    s.undo();
    expect(s.model).toBe(before);
  });
});
