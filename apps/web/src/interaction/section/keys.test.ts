// Klávesy, posun a přiblížení okna řezu a pohledu (revize 61-3; standard ručního kreslení 2.12, 2.15).
import { describe, expect, it } from 'vitest';
import { dimensioned, EMPTY, room } from './scene.ts';

const T = 'standard ručního kreslení / klávesy v řezu';

describe(T, () => {
  it(`${T}: Esc ve Výběru zruší výběr`, () => {
    const { s, d } = room();
    d.click(2150, 500);
    expect(d.key('Escape')).toBe(true);
    expect(s.selection.empty).toBe(true);
  });

  it(`${T}: Del smaže vybrané prvky i anotace, jeden krok Zpět je vrátí`, () => {
    const { s, d, level, dim, tag } = dimensioned();
    d.click(5000, 3000);
    d.click(6600, 700, { shift: true });
    d.click(3000, 3400, { shift: true });
    d.key('Delete');
    expect(d.names()).toEqual(['selection.delete']);
    expect([s.model.levelDims[level], s.model.sectionDims[dim], s.model.compositionTags[tag]]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    d.key('z', { ctrl: true });
    expect(s.model.levelDims[level]).toBeDefined();
    d.key('y', { ctrl: true });
    expect(s.model.levelDims[level]).toBeUndefined();
  });

  it(`${T}: Zpět během rozdělaného popisu skladby kreslení ukončí (revize 50-2)`, () => {
    const { s, d } = dimensioned();
    d.click(5850, 500);
    d.key('Delete');
    s.setTool('compositionTag');
    d.click(4000, 2870);
    d.click(4000, 3500);
    s.undo();
    d.names();
    d.key('Enter');
    expect(d.names()).toEqual([]);
  });

  it(`${T}: prostřední tlačítko posouvá výkres a výběr nechá`, () => {
    const { d, left } = room();
    d.click(2150, 500);
    const { ox, oy } = d.v;
    d.move(EMPTY.x, EMPTY.y);
    d.press({ button: 1 });
    d.move(EMPTY.x + 1000, EMPTY.y + 500);
    d.release({ button: 1 });
    expect(d.v.ox - ox).toBeCloseTo(1000 * d.v.s, 3);
    expect(d.v.oy - oy).toBeCloseTo(-500 * d.v.s, 3);
    expect(d.picked()).toEqual({ wallIds: [left] });
    // Po puštění se výkres za myší nehýbe.
    const ox1 = d.v.ox;
    d.move(EMPTY.x, EMPTY.y);
    expect(d.v.ox).toBe(ox1);
  });
});

describe('revize 61-1 / rozdíly řezu proti půdorysu (dnešní stav před převodem)', () => {
  it('revize 61-1 / rozdíly: Ctrl + rámeček přidává; F3, F8 a šipky řez nezná', () => {
    const { s, d, left, right, win } = room();
    d.click(5850, 500);
    d.drag({ x: 1500, y: 3400 }, { x: 2600, y: -300 }, { ctrl: true });
    expect(d.picked()).toEqual({ wallIds: [right, left], openingIds: [win] });
    expect([d.key('F3'), d.key('F8'), d.key('ArrowUp'), d.key('c', { ctrl: true })]).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(s.clipboard).toBeNull();
  });

  it('revize 61-1 / rozdíly: Posun přichytává i s vypnutým F3 a F8 nedrží směr', () => {
    const { s, d } = room();
    s.screen = { ...s.screen, snap: false, ortho: true };
    d.click(5850, 500);
    d.key('m');
    d.move(6290, 3010);
    expect(d.snap()).toMatch(/^roh/);
  });
});
