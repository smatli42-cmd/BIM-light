// Napsaná délka volného zábradlí (návrhy po kontrolách 30. 12., docs/akceptace-po-kontrolach-2026-12-30.md).
import { describe, expect, it } from 'vitest';
import { railingDefaults } from '../../session/railing-defaults.ts';
import { toolBench } from '../../testing/tool-bench.ts';

const A8 = 'návrhy 12-30 / A8';

/** Volné zábradlí se začátkem v počátku. */
function railing() {
  const b = toolBench();
  railingDefaults(b.s).method = 'free';
  b.s.setTool('railing');
  b.click(0, 0);
  const pts = () => {
    const seg = Object.values(b.s.model.railings)[0]?.segments[0];
    return seg?.kind === 'free' ? seg.points.map((p) => [Math.round(p.x), Math.round(p.y)]) : [];
  };
  return { ...b, pts, count: () => b.s.tool.overlay().markers?.length ?? 0 };
}

describe(A8, () => {
  it(`${A8}: 2500 doprava, 1200 dolů, Enter bez čísla dokončí`, () => {
    const { move, type, key, pts, s } = railing();
    move(3000, 0);
    type('2500');
    key('Enter');
    move(2500, -900);
    type('1200');
    key('Enter');
    expect(Object.keys(s.model.railings)).toHaveLength(0);
    key('Enter');
    expect(pts()).toEqual([
      [0, 0],
      [2500, 0],
      [2500, -1200],
    ]);
  });

  it(`${A8}: Backspace maže nejdřív číslici, pak bod; Tab píše úhel`, () => {
    const { move, type, key, count, s } = railing();
    move(3000, 0);
    type('25');
    key('Backspace');
    expect(s.typed.len).toBe('2');
    key('Backspace');
    expect(count()).toBe(1);
    type('1000');
    key('Tab');
    type('90');
    expect(s.typed).toMatchObject({ field: 'ang', len: '1000', ang: '90' });
    key('Enter');
    expect(count()).toBe(2);
    expect(s.typed).toMatchObject({ field: 'len', len: '', ang: '' });
    key('Backspace');
    expect(count()).toBe(1);
    key('Backspace');
    expect(count()).toBe(0);
  });

  it(`${A8}: klik s napsaným číslem položí napsanou délku, Ctrl+Z číslo smaže a bod nechá`, () => {
    const { move, type, key, click, count, s } = railing();
    move(3000, 0);
    type('700');
    key('z', { ctrl: true });
    expect([s.typed.len, count()]).toEqual(['', 1]);
    type('700');
    click(3000, 0);
    expect(s.tool.overlay().markers?.[1]?.x).toBeCloseTo(700, 6);
  });
});
