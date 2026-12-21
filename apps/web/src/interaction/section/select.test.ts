// Výběr v okně řezu a pohledu (revize 61-3; pravidla-interakce: Výběr, standard ručního kreslení 2.7a).
import { describe, expect, it } from 'vitest';
import { dimensioned, EMPTY, room } from './scene.ts';

const T = 'pravidla-interakce / výběr v řezu';

describe(`${T}: klik`, () => {
  it(`${T}: klik vybere stěnu, okno a strop; klik do prázdna výběr zruší`, () => {
    const { d, left, slab, win } = room();
    d.click(2150, 500);
    expect(d.picked()).toEqual({ wallIds: [left] });
    d.click(2150, 1500);
    expect(d.picked()).toEqual({ openingIds: [win] });
    d.click(5000, 2870);
    expect(d.picked()).toEqual({ slabIds: [slab] });
    d.click(EMPTY.x, EMPTY.y);
    expect(d.picked()).toEqual({});
  });

  it(`${T}: Shift i Ctrl + klik přidá a ubere, do prázdna výběr nechá`, () => {
    const { d, left, right, slab } = room();
    d.click(2150, 500);
    d.click(5850, 500, { shift: true });
    d.click(5000, 2870, { ctrl: true });
    expect(d.picked()).toEqual({ wallIds: [left, right], slabIds: [slab] });
    d.click(5850, 500, { ctrl: true });
    expect(d.picked()).toEqual({ wallIds: [left], slabIds: [slab] });
    d.click(EMPTY.x, EMPTY.y, { shift: true });
    expect(d.picked()).toEqual({ wallIds: [left], slabIds: [slab] });
  });

  it(`${T}: klik na vybraný prvek výběr víc prvků nezruší`, () => {
    const { d, left, right } = room();
    d.click(2150, 500);
    d.click(5850, 500, { shift: true });
    d.click(2150, 500);
    expect(d.picked()).toEqual({ wallIds: [left, right] });
  });

  it(`${T}: filtr výběru platí i v řezu (stěny vypnuté = klik na stěnu nic nevybere)`, () => {
    const { s, d, slab } = room();
    s.filter = { ...s.filter, walls: false };
    d.click(2150, 500);
    expect(d.picked()).toEqual({});
    d.click(5000, 2870);
    expect(d.picked()).toEqual({ slabIds: [slab] });
  });

  it(`${T}: prvek pod kurzorem se zvýrazní před klikem a mimo prvky zhasne`, () => {
    const { d, left } = room();
    d.move(2150, 500);
    expect(d.lit()).toEqual([left]);
    d.move(EMPTY.x, EMPTY.y);
    expect(d.lit()).toEqual([]);
  });
});

describe(`${T}: rámeček`, () => {
  it(`${T}: zleva doprava jen celé prvky, zprava doleva i protnuté`, () => {
    const { d, left, back, win, slab } = room();
    d.drag({ x: 1500, y: 3400 }, { x: 2600, y: -300 });
    expect(d.picked()).toEqual({ wallIds: [left], openingIds: [win] });
    d.drag({ x: 2600, y: 3400 }, { x: 1500, y: -300 });
    const p = d.picked();
    expect(new Set(p.wallIds)).toEqual(new Set([left, back]));
    expect([p.openingIds, p.slabIds]).toEqual([[win], [slab]]);
  });

  it(`${T}: Shift + rámeček přidá a nic neubere, tah do 4 px je klik do prázdna`, () => {
    const { d, left, right, win } = room();
    d.click(5850, 500);
    d.drag({ x: 1500, y: 3400 }, { x: 2600, y: -300 }, { shift: true });
    expect(d.picked()).toEqual({ wallIds: [right, left], openingIds: [win] });
    d.drag(EMPTY, { x: EMPTY.x + 20, y: EMPTY.y });
    expect(d.picked()).toEqual({});
  });
});

describe(`${T}: Tab, Ctrl+A, pravé tlačítko`, () => {
  it(`${T}: Tab posouvá předvýběr a klik vybere zvýrazněného; Shift+Tab zpět, Esc zruší`, () => {
    const { d, win, back } = room();
    d.move(2150, 1500);
    expect(d.lit()).toEqual([win]);
    expect(d.card()).toBeNull();
    expect(d.key('Tab')).toBe(true);
    const second = d.lit()[0]!;
    expect(second).not.toBe(win);
    expect(d.card()).toMatchObject({ id: second });
    d.key('Tab', { shift: true });
    expect(d.lit()).toEqual([win]);
    d.key('Tab');
    d.press();
    d.release();
    expect(Object.values(d.picked())).toEqual([[second]]);
    d.key('Escape');
    expect(d.card()).toBeNull();
    // Kandidáti jsou řazení podle hloubky; zadní stěna za řezem je mezi nimi.
    d.move(2150, 1500);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      seen.add(d.lit()[0]!);
      d.key('Tab');
    }
    expect(seen.has(back)).toBe(true);
  });

  it(`${T}: Ctrl+A vybere vše v řezu podle filtru`, () => {
    const { s, d, left, back, right, slab, win } = room();
    d.move(EMPTY.x, EMPTY.y);
    d.key('a', { ctrl: true });
    const p = d.picked();
    expect(new Set(p.wallIds)).toEqual(new Set([left, back, right]));
    expect([p.slabIds, p.openingIds]).toEqual([[slab], [win]]);
    s.filter = { ...s.filter, slabs: false };
    d.key('a', { ctrl: true });
    expect(d.picked().slabIds).toBeUndefined();
  });

  it(`${T}: pravé tlačítko vybere prvek a ukáže nabídku stěny a okna`, () => {
    const { s, d, left, win } = room();
    d.click(2150, 500, { button: 2 });
    expect(d.picked()).toEqual({ wallIds: [left] });
    const wall = s.menu;
    expect(wall?.items.some((i) => i.label.startsWith('Smazat'))).toBe(true);
    d.click(2150, 1500, { button: 2 });
    expect(d.picked()).toEqual({ openingIds: [win] });
    expect(s.menu).not.toBe(wall);
  });
});

describe(`${T}: anotace řezu`, () => {
  it(`${T}: klik vybere výškovou kótu, délkovou kótu, popis skladby i 2D čáru; Shift přidá`, () => {
    const { d, level, dim, tag, line } = dimensioned();
    d.click(5000, 3000);
    expect(d.picked()).toEqual({ levelDimIds: [level] });
    d.click(6600, 700);
    expect(d.picked()).toEqual({ levelDimIds: [dim] });
    d.click(3000, 3400);
    expect(d.picked()).toEqual({ levelDimIds: [tag] });
    d.click(5000, 3000, { shift: true });
    expect(d.picked()).toEqual({ levelDimIds: [tag, level] });
    d.click(800, 500);
    expect(d.picked()).toEqual({ draftIds: [line] });
  });

  it(`${T}: pravé tlačítko na délkové kótě nabídne Kótovací styl a Smazat kótu`, () => {
    const { s, d, dim } = dimensioned();
    d.click(6600, 700, { button: 2 });
    expect(s.menu?.items.map((i) => i.label)).toEqual(['Kótovací styl…', 'Smazat kótu']);
    s.menu?.items[1]?.action();
    expect(s.model.sectionDims[dim]).toBeUndefined();
  });
});
