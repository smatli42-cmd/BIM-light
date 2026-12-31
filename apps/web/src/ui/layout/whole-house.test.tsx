import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { openWholeHouse, wholeHouse } from '../../session/whole-house.ts';
import { byId, El, fire, installDom } from '../../testing/tiny-dom.ts';

installDom();
const { WholeHouseDialog } = await import('./WholeHouseDialog.tsx');

describe('návrhy 12-30 / B2', () => {
  it('návrhy 12-30 / B2: okno Otočit celý dům otočí stěnu kolem počátku i bez výběru', () => {
    const s = new Session();
    const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 10000, y: 0 } };
    s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
    const root = new El('div');
    openWholeHouse(s, 'turn');
    act(() => render(<WholeHouseDialog s={s} />, root as never));
    const angle = byId(root, 'whole-house-angle');
    angle.value = '15';
    act(() => fire(angle, 'input'));
    act(() => fire(byId(root, 'whole-house-origin'), 'click'));
    act(() => fire(byId(root, 'whole-house-ok'), 'click'));
    const [wall] = Object.values(s.model.elements);
    if (wall?.category !== 'wall') throw new Error('chybí stěna');
    expect(wall.path.end.x).toBeCloseTo(9659.3, 1);
    expect(wall.path.end.y).toBeCloseTo(2588.2, 1);
    expect(wholeHouse(s)).toBeNull();
  });
});
