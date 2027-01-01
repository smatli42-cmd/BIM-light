// Dosah směru v bodech obrazovky na všech plochách (standard ručního kreslení 2.2, přepínač smer-u-kurzoru).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAG_PX } from '../interaction/mode.ts';
import { polarPoint } from '../ui/room-elevation/free-divide.ts';
import { paperSnap } from '../ui/sheet/paper-snap.ts';
import { DIRECTION_PX, directionReach } from './direction-reach.ts';
import { Session } from './session.ts';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../flags.ts', async (load) => ({
  ...(await load<typeof import('../flags.ts')>()),
  flag: (name: string) => name === 'smer-u-kurzoru' && on.value,
}));

const T = 'standard-rucni-kresleni 2.2 / směr u dlouhých hran';
const none = { field: 'len' as const, len: '', ang: '' };
const from = { x: 0, y: 0 };

beforeEach(() => void (on.value = true));

describe('dosah přitažení směru', () => {
  it(`${T}: dosah je začátek tahu; bez přepínače a při psaní míry rozhoduje jen úhel`, () => {
    expect(DIRECTION_PX).toBe(DRAG_PX);
    expect(directionReach(none, 10)).toBe(40);
    expect(directionReach({ ...none, len: '5' }, 10)).toBeUndefined();
    expect(directionReach({ ...none, ang: '5' }, 10)).toBeUndefined();
    on.value = false;
    expect(directionReach(none, 10)).toBeUndefined();
  });

  it(`${T}: půdorys podle zvětšení; napsaná délka drží vodorovnou jako dosud`, () => {
    const s = new Session();
    const mm = s.viewport.px(1);
    const raw = { x: 1000 * mm, y: 7 * mm };
    expect(Math.abs(s.snap(raw, { from }).point.y)).toBeGreaterThan(6 * mm);
    expect(s.snap(raw, { from, orthoOnly: true }).point.y).toBeCloseTo(0, 6);
    s.typed.len = '5000';
    expect(s.snap(raw, { from }).point.y).toBeCloseTo(0, 6);
    s.typed.len = '';
    on.value = false;
    expect(s.snap(raw, { from }).point.y).toBeCloseTo(0, 6);
  });

  it(`${T}: papír i dělení obkladu`, () => {
    const s = new Session();
    const paper = (y: number) =>
      paperSnap(s.model, { kind: 'sheet', sheetId: 'x' }, null, (n) => n * 0.2, { x: 200, y }, { from }).point
        .y;
    expect(paper(0.5)).toBeCloseTo(0, 6);
    expect(paper(3)).toBeCloseTo(3, 0);
    const reach = directionReach(none, 10);
    expect(polarPoint(from, { x: 9000, y: 30 }, reach).y).toBeCloseTo(0, 6);
    expect(polarPoint(from, { x: 9000, y: 100 }, reach)).toEqual({ x: 9000, y: 100 });
  });
});
