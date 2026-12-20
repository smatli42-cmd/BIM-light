// Z2 – knihovna značek 2D (docs/maketa-znacky-2d.md kap. 1, navrh-znacky-2d kap. 7).
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { symbolLibrary, symbolPreview } from './library.ts';

function setup() {
  const c = start();
  const [auto] = c.ai.call<string[]>('block.create', {
    name: 'Auto',
    purpose: 'symbol',
    units: 'model',
    category: 'sc-vegetation',
  });
  c.ai.call('draft.create', {
    blockId: auto,
    shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 4300, y: 2400 } },
  });
  const [sever] = c.ai.call<string[]>('block.create', { name: 'Sever', purpose: 'symbol', units: 'paper' });
  c.ai.call('draft.create', { blockId: sever, shape: { kind: 'circle', center: { x: 0, y: 0 }, radius: 5 } });
  return { c, auto, sever };
}

describe('Z2 knihovna značek', () => {
  it('maketa-znacky-2d 1: oddíly Výkresové první, kategorie s počty, velikost v mm', () => {
    const { c, auto } = setup();
    const lib = symbolLibrary(c.ai.model());
    expect(lib.sections.map((s) => s.kind)).toEqual(['paper', 'model']);
    expect(lib.sections[1]?.count).toBe(1);
    expect(lib.sections[1]?.categories.find((k) => k.id === 'sc-vegetation')?.count).toBe(1);
    const a = must(lib.symbols.find((s) => s.id === auto));
    expect([a.width, a.height, a.source]).toEqual([4300, 2400, 'project']);
  });
  it('maketa-znacky-2d 1: hledání podle části názvu', () => {
    const { c } = setup();
    expect(symbolLibrary(c.ai.model(), 'sev').symbols.map((s) => s.name)).toEqual(['Sever']);
  });
  it('maketa-znacky-2d 1: náhled dlaždice má kresbu a obálku', () => {
    const { c, sever } = setup();
    const p = symbolPreview(c.ai.model(), sever!);
    expect(p.primitives.length).toBeGreaterThan(0);
    expect(p.box?.max.x).toBeCloseTo(5);
  });
});
