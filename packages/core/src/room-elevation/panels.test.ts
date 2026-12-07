import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { elevationPanels, markOf, toDrawing } from './panels.ts';
import { testBath } from './test-room.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: rozvržení rozvinutého pohledu', () => {
  it('stěny po směru hodin od severu (A = pohled k +Y), podlaha a strop ve druhé řadě', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const panels = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25);
    expect(panels.map((p) => p.mark)).toEqual(['A', 'B', 'C', 'D', '', '']);
    expect(panels.map((p) => Math.round(p.box.u1))).toEqual([3000, 2000, 3000, 2000, 3000, 3000]);
    expect(panels.slice(4).map((p) => p.place)).toEqual(['floor', 'ceiling']);
    // A = severní stěna s oknem, B vpravo od ní = východní (x = 3000).
    expect(panels[0]!.openings).toHaveLength(1);
    expect(panels[3]!.openings).toHaveLength(1);
    // Panely jdou zleva doprava s mezerou 32 mm na papíře.
    expect(panels[1]!.dx).toBeCloseTo(3000 + 32 * 25);
    // Druhá řada leží pod první; strop v orientaci půdorysu (zrcadlově).
    expect(panels[5]!.flipV).toBe(true);
    expect(toDrawing(panels[4]!, { x: 0, y: 2000 }).y).toBeCloseTo(-44 * 25);
  });

  it('pravý konec stěny navazuje v půdorysu na levý konec další (stěna vpravo)', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const panels = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25).filter(
      (p) => p.place === 'wall',
    );
    const wallIds = panels.map((p) => p.wallId);
    expect(new Set(wallIds).size).toBe(4);
    // Severní stěna (y = 2000) je ve výkrese první, východní druhá.
    const path = (i: number) =>
      (f.model.elements[wallIds[i]!] as unknown as { path: { start: { x: number; y: number } } }).path;
    expect(path(0).start.y).toBeGreaterThan(1900);
    expect(path(1).start.x).toBeGreaterThan(2900);
  });

  it('jedna stěna: jen její panel na začátku výkresu, označení zůstane', () => {
    const f = fixture();
    const { roomId } = testBath(f);
    const all = elevationPanels(f.model, f.model.rooms[roomId]!, null, 25);
    const c = all[2]!;
    const one = elevationPanels(f.model, f.model.rooms[roomId]!, `${c.wallId}:${c.side}`, 25);
    expect(one.map((p) => [p.mark, p.dx])).toEqual([['C', 0]]);
  });

  it('označení za Z pokračuje AA', () => {
    expect([markOf(0), markOf(25), markOf(26), markOf(27)]).toEqual(['A', 'Z', 'AA', 'AB']);
  });
});
