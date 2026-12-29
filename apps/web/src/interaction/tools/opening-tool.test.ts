// Nástroje Otvor, Okno a Dveře myší a klávesnicí (docs/katalog-okna-dvere.md 21, základ 19; fronta 51-2): klik,
// přichycení, Alt, Mezerník, Esc a Zpět.
import { wallSection, type Opening } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { toolBench } from '../../testing/tool-bench.ts';
import type { ToolId } from '../types.ts';

const T = 'katalog-okna-dvere 21';

/** Stěna 6 m podél osy x (tloušťka nahoru) a zapnutý nástroj. */
function bench(tool: ToolId = 'opening') {
  const b = toolBench();
  const wallId = b.wall({ x: 0, y: 0 }, { x: 6000, y: 0 });
  b.s.setTool(tool);
  const openings = (): Opening[] => Object.values(b.s.model.openings);
  return { ...b, wallId, openings };
}
/** Tloušťka stěny = y protilehlého líce. */
const thick = (b: ReturnType<typeof bench>) => {
  const { ref, opp } = wallSection(b.s.model, b.walls()[0]!).faces;
  return Math.max(Math.abs(ref), Math.abs(opp));
};
const value = (b: ReturnType<typeof bench>, label: string) =>
  b.s.tool.tracker()?.find((f) => f.label === label)?.value;

describe(`${T}: nástroj Otvor`, () => {
  it(`${T}: klik vloží otvor středem pod kurzor s rozměry z panelu; model se do kliku nemění`, () => {
    const b = bench();
    b.s.openingDefaults = { ...b.s.openingDefaults, width: 1000, height: 2100, sill: 0 };
    const before = b.s.model;
    b.move(2000, 100, { alt: true });
    expect(b.s.tool.overlay().ghosts).toHaveLength(1);
    expect(value(b, 'Otvor')).toBe('1000 × 2100');
    expect(b.s.model).toBe(before);
    b.click(2000, 100, { alt: true });
    expect(b.openings()).toHaveLength(1);
    const [o] = b.openings();
    expect(o).toMatchObject({ hostId: b.wallId, width: 1000, height: 2100, sill: 0 });
    expect(o?.offset).toBeCloseTo(1500, 6);
    // Nástroj zůstává: další klik vloží další otvor.
    b.click(4500, 100, { alt: true });
    expect(b.openings()).toHaveLength(2);
    expect(b.s.tool.id).toBe('opening');
  });

  it(`${T}: poblíž středu stěny se otvor chytí na střed, Alt přichycení vypne`, () => {
    const b = bench();
    b.move(3040, 100);
    expect(b.s.tool.overlay().snap?.label).toMatch(/střed/i);
    b.click(3040, 100);
    expect(b.openings()[0]?.offset).toBeCloseTo(2400, 6);
    b.s.undo();
    b.click(3040, 100, { alt: true });
    expect(b.openings()[0]?.offset).toBeCloseTo(2440, 6);
  });

  it(`${T}: mimo stěnu se nic nevloží; kde se otvor nevejde, řekne to a model nezmění`, () => {
    const b = bench();
    b.click(3000, 3000);
    expect(b.openings()).toHaveLength(0);
    expect(b.s.tool.tracker()).toBeNull();
    b.click(3000, 100);
    const before = b.s.model;
    b.move(3300, 100, { alt: true });
    const why = () => b.s.tool.tracker()?.at(-1)?.value;
    const width = b.openings()[0]!.width;
    expect(why()).toBe(
      `nevejde se: otvor se o ${width - 300} mm překrývá s otvorem ${width} × ${b.openings()[0]!.height} ve stejné stěně`,
    );
    b.move(5900, 100, { alt: true });
    expect(why()).toBe(`nevejde se: otvor by o ${width / 2 - 100} mm vyčníval za konec stěny`);
    b.move(3300, 100, { alt: true });
    expect(b.s.tool.overlay()).toEqual({});
    b.click(3300, 100, { alt: true });
    expect(b.s.model).toBe(before);
    expect(b.bad()).toHaveLength(1);
  });

  it(`${T}: pravé tlačítko nevkládá, Esc vrátí Výběr a otvory nechá, Zpět vrátí po jednom`, () => {
    const b = bench();
    const before = b.s.model;
    b.click(1500, 100, { button: 2 });
    expect(b.openings()).toHaveLength(0);
    b.click(1500, 100);
    b.click(4500, 100);
    b.key('Escape');
    expect(b.s.tool.id).toBe('select');
    expect(b.openings()).toHaveLength(2);
    b.key('z', { ctrl: true });
    expect(b.openings()).toHaveLength(1);
    b.key('z', { ctrl: true });
    expect(b.s.model).toBe(before);
    b.key('y', { ctrl: true });
    expect(b.openings()).toHaveLength(1);
  });

  it(`základ 6: otvor myší a příkazem opening.create je stejný`, () => {
    const b = bench();
    b.click(3000, 100);
    const [mouse] = b.openings();
    b.s.undo();
    const { host: _host, slabMethod: _method, ...size } = b.s.openingDefaults;
    const params = { wallId: b.wallId, offset: 2400, ...size, status: b.s.options.newStatus };
    expect(b.s.run('opening.create', params).ok).toBe(true);
    expect({ ...b.openings()[0], id: '' }).toEqual({ ...mouse, id: '' });
  });
});

describe(`${T}: nástroje Okno a Dveře`, () => {
  it(`${T}: otvírá se na stranu kurzoru, mezerník obrátí levé / pravé`, () => {
    const b = bench('door');
    b.click(1500, 0);
    b.key(' ');
    b.click(4500, thick(b));
    const [a, c] = b.openings();
    expect(b.openings()).toHaveLength(2);
    expect(a?.fill?.openSide).not.toBe(c?.fill?.openSide);
    expect(a?.fill?.mirror).not.toBe(c?.fill?.mirror);
  });

  it(`${T}: šablona se stane typem projektu jen jednou; Zpět vrátí okno i typ`, () => {
    const b = bench('window');
    const before = b.s.model;
    b.click(1500, 100);
    b.click(4500, 100);
    const types = new Set(b.openings().map((o) => o.fill?.typeId));
    expect(b.openings()).toHaveLength(2);
    expect(types.size).toBe(1);
    expect(types).not.toContain(undefined);
    b.key('z', { ctrl: true });
    b.key('z', { ctrl: true });
    expect(b.s.model).toBe(before);
    // Typ po Zpět zmizel: další klik ho založí znovu a okno se vloží.
    b.click(1500, 100);
    expect(b.openings()).toHaveLength(1);
    expect(b.bad()).toEqual([]);
  });
});
