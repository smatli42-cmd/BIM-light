// Česká klávesnice: číslice horní řady se píšou se Shiftem (zkouška na cizím počítači 2026-12-30).
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';

const T = 'revize 2026-12-30 / jiný počítač: česká klávesnice';

/** Stěna šikmo z bodu, délka napsaná číslicemi se Shiftem nebo bez něj. */
function wall(digitShift: boolean, moveShift = false) {
  const s = new Session();
  s.viewport.resize(1000, 700);
  const { controller } = attachPlan(s);
  s.setTool('wall');
  controller.move(at(300, 400));
  controller.down(at(300, 400));
  controller.up(at(300, 400));
  controller.move({ ...at(450, 337), shift: moveShift });
  for (const key of '2350') controller.key({ key, shift: digitShift, ctrl: false, alt: false });
  controller.key({ key: 'Enter', shift: false, ctrl: false, alt: false });
  const el = Object.values(s.model.elements).find((e) => e.category === 'wall');
  if (el?.category !== 'wall') throw new Error('stěna nevznikla');
  const { start, end } = el.path;
  return { x: Math.round(end.x - start.x), y: Math.round(end.y - start.y) };
}

describe(T, () => {
  it(`${T}: délka psaná horní řadou se Shiftem nechá směr, kam míří myš`, () => {
    const plain = wall(false);
    expect(Math.hypot(plain.x, plain.y)).toBeCloseTo(2350, -1);
    expect(plain.y).not.toBe(0);
    expect(wall(true)).toEqual(plain);
  });

  it(`${T}: Shift držený při pohybu myši dál kreslí vodorovně, i když číslo jde z numerické klávesnice`, () => {
    expect(wall(false, true)).toEqual({ x: 2350, y: 0 });
  });
});
