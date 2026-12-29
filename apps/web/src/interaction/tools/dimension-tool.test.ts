// Nástroj Kóta myší a klávesnicí (docs/pravidla-interakce-bim-light.md, kóty 2, 3, 7, 11; fronta 51-2): řada líců,
// klik do prázdna, Shift, Esc a Zpět.
import type { Dimension } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { toolBench } from '../../testing/tool-bench.ts';

const T = 'pravidla-interakce / kóty';

/** Tři svislé stěny s referenčním lícem na x = 0, 3000 a 5000. */
function bench() {
  const b = toolBench();
  const ids = [0, 3000, 5000].map((x) => b.wall({ x, y: 0 }, { x, y: 4000 }));
  b.s.setTool('dimension');
  const dims = (): Dimension[] => Object.values(b.s.model.dimensions);
  const values = () => dims().map((d) => Math.round(valueOf(b, d)));
  return { ...b, ids, dims, values };
}
/** Skutečná míra mezi referenčními líci (x stěn). */
function valueOf(b: ReturnType<typeof toolBench>, d: Dimension): number {
  if (d.kind !== 'linear') return NaN;
  const [p, q] = d.refs.map((r) => ('wallId' in r ? b.walls().find((w) => w.id === r.wallId) : undefined));
  return Math.abs((q?.path.start.x ?? NaN) - (p?.path.start.x ?? NaN));
}

describe('standard-rucni-kresleni 2.12: klávesy v nástroji Kóta', () => {
  it('standard-rucni-kresleni 2.12: Backspace ubere poslední líc, další klik v řadě pokračuje', () => {
    const b = bench();
    b.click(0, 1000);
    b.click(3000, 1000);
    b.key('Backspace');
    b.click(5000, 1000);
    b.click(4000, 5000);
    expect(b.values()).toEqual([5000]);
    b.click(0, 1000);
    b.click(3000, 1000);
    b.key('Backspace');
    b.key('Backspace');
    expect(b.s.tool.overlay().draftDims).toEqual([]);
    expect(b.s.tool.escape()).toBe(false);
  });

  it('standard-rucni-kresleni 2.12: Enter řadu usadí u kurzoru', () => {
    const b = bench();
    b.click(0, 1000);
    b.key('Enter');
    expect(b.values()).toEqual([]);
    b.click(3000, 1000);
    b.move(1500, 5000);
    b.key('Enter');
    expect(b.values()).toEqual([3000]);
    expect(b.s.tool.overlay().draftDims).toEqual([]);
  });

  it('standard-rucni-kresleni 2.12: klik vedle po prvním líci řekne, co chybí, a líc nechá', () => {
    const b = bench();
    b.click(0, 1000);
    b.click(1500, 5000);
    expect(b.bad()).toEqual(['Klikni na druhý líc; Esc kótu zruší.']);
    b.click(3000, 1000);
    b.click(1500, 5000);
    expect(b.values()).toEqual([3000]);
  });

  it('standard-rucni-kresleni 2.12: Úhel – Backspace vrátí první stěnu, rovnoběžná druhá první nezruší', () => {
    const b = bench();
    b.wall({ x: 0, y: 4500 }, { x: 8000, y: 5500 });
    b.s.setTool('angle');
    b.click(0, 1000);
    b.key('Backspace');
    b.click(5000, 1000);
    b.click(3000, 1000);
    expect(b.bad()).toEqual(['Stěny jsou rovnoběžné, úhel nemají.']);
    b.click(7000, 5375);
    expect(b.dims().map((d) => d.kind)).toEqual(['angular']);
  });
});

describe(`${T} 7: řada kót`, () => {
  it(`${T} 2, 7: líce se klikají po jednom, řada se nese na myši a vznikne až klikem do prázdna`, () => {
    const b = bench();
    const before = b.s.model;
    b.click(0, 1000);
    expect(b.s.tool.overlay().faces).toHaveLength(2);
    b.click(3000, 1000);
    b.click(5000, 1000);
    b.move(4000, 5000);
    expect(b.s.tool.overlay().draftDims).toHaveLength(2);
    expect(b.s.model).toBe(before);
    b.click(4000, 5000);
    expect(b.values()).toEqual([3000, 2000]);
    // Další klik na líc začíná novou, samostatnou sadu.
    expect(b.s.tool.overlay().draftDims).toEqual([]);
    expect(b.s.tool.id).toBe('dimension');
    b.key('z', { ctrl: true });
    expect(b.s.model).toBe(before);
    b.key('y', { ctrl: true });
    expect(b.dims()).toHaveLength(2);
  });

  it(`${T} 7: každý líc jen jednou – druhý klik na týž líc řekne proč a řadu nezmění`, () => {
    const b = bench();
    b.click(0, 1000);
    b.click(0, 2000);
    expect(b.bad()).toEqual(['Tento líc už v řadě je; každý líc jen jednou.']);
    b.click(3000, 1000);
    b.click(0, 1000);
    expect(b.bad()).toHaveLength(2);
    b.click(1500, 5000);
    expect(b.values()).toEqual([3000]);
  });

  it(`${T} 7: Shift+klik na líc úsek přeskočí`, () => {
    const b = bench();
    const far = b.wall({ x: 8000, y: 0 }, { x: 8000, y: 4000 });
    b.click(0, 1000);
    b.click(3000, 1000);
    b.click(5000, 1000, { shift: true });
    b.click(8000, 1000);
    b.click(4000, 5000);
    expect(b.values()).toEqual([3000, 3000]);
    const last = b.dims().at(-1);
    expect(last?.kind === 'linear' && last.refs.map((r) => 'wallId' in r && r.wallId)).toEqual([
      b.ids[2],
      far,
    ]);
  });

  it(`${T} 2: Esc řadu nechá na místě a řetěz ukončí, další Esc vrátí Výběr`, () => {
    const b = bench();
    b.click(0, 1000);
    b.click(3000, 1000);
    b.move(1500, 2500);
    b.key('Escape');
    expect(b.values()).toEqual([3000]);
    expect(b.s.tool.id).toBe('dimension');
    // Jen první líc: Esc ho zahodí, kóta nevznikne.
    b.click(3000, 1000);
    b.key('Escape');
    expect(b.dims()).toHaveLength(1);
    expect(b.s.tool.id).toBe('dimension');
    b.key('Escape');
    expect(b.s.tool.id).toBe('select');
  });

  it(`${T} 7: klik do prázdna bez druhého líce nic nevytvoří; kolmý líc odmítne a řada trvá`, () => {
    const b = bench();
    b.wall({ x: 6000, y: 6000 }, { x: 10_000, y: 6000 });
    const before = b.s.model;
    b.click(0, 1000);
    b.click(8000, 6000);
    expect(b.bad()).toHaveLength(1);
    b.click(3000, 1000);
    b.click(1500, 5000);
    expect(b.values()).toEqual([3000]);
    b.s.undo();
    expect(b.s.model).toBe(before);
    b.click(0, 1000);
    b.click(1500, 5000);
    expect(b.s.model).toBe(before);
  });

  it(`${T} 11: tatáž dvojice líců může mít kót víc, ${T} 3: vedle řady se čára zarovná, Alt ne`, () => {
    const b = bench();
    const row = (y: number, held = {}) => {
      b.click(0, 1000);
      b.click(3000, 1000);
      b.move(1500, y, held);
      const guided = b.s.tool.overlay().guides?.length;
      b.click(1500, y, held);
      return guided;
    };
    row(5000);
    expect(row(5030)).toBe(1);
    expect(row(5030, { alt: true })).toBe(0);
    expect(b.values()).toEqual([3000, 3000, 3000]);
    const offsets = b.dims().map((d) => (d.kind === 'linear' ? Math.round(d.offset) : NaN));
    expect(offsets[1]).toBe(offsets[0]);
    expect(Math.abs((offsets[2] ?? 0) - (offsets[0] ?? 0))).toBe(30);
  });
});

describe(`${T}: celá stěna`, () => {
  it(`${T}: volba Celou stěnu – první klik vybere, druhý položí; Esc zruší bez kóty`, () => {
    const b = bench();
    b.s.options.dimPick = 'wall';
    b.s.options.dimWalls = false;
    const before = b.s.model;
    b.click(0, 1000);
    b.move(-900, 1000);
    expect(b.s.tool.overlay().draftDims?.length).toBeGreaterThan(0);
    b.key('Escape');
    expect(b.s.model).toBe(before);
    expect(b.s.tool.id).toBe('dimension');
    b.click(0, 1000);
    b.click(-900, 1000);
    expect(b.dims().length).toBeGreaterThan(0);
    b.key('z', { ctrl: true });
    expect(b.s.model).toBe(before);
  });
});
