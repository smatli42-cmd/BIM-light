import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { openRoomNumbers, renumberedStorey } from '../../session/room-numbers.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { RoomNumbersDialog } = await import('./RoomNumbersDialog.tsx');

describe('návrhy 12-30 / A15', () => {
  it('návrhy 12-30 / A15: okno ukáže, co vyjde, tlačítko přečísluje a okno zavře', () => {
    const s = new Session();
    const a = { x: 0, y: 0 };
    s.run('wall.rectangle', { storeyId: s.storeyId, typeId: s.wallTypeId, a, b: { x: 4000, y: 3000 } });
    s.run('room.create', { storeyId: s.storeyId, point: { x: 1000, y: 1000 }, number: '1.07' });
    const root = new El('div');
    const draw = () => act(() => render(<RoomNumbersDialog s={s} />, root as never));
    openRoomNumbers(s, s.storeyId);
    draw();
    const text = byId(root, 'room-numbers-preview').firstChild as unknown as { data: string };
    expect(text.data).toBe('Vyjde 1.01. Místností 1, číslo se změní u 1.');
    act(() => fire(byId(root, 'room-numbers-ok'), 'click'));
    expect(Object.values(s.model.rooms).map((r) => r.number)).toEqual(['1.01']);
    expect(renumberedStorey(s)).toBeNull();
  });
});
