// AI scénář – skladba a díly schodiště, etapa K2 (navrh-schodiste-ai-2 část 2.7, rozhodnutí C6, C7, Z3):
// AI vybere skladbu z knihovny, upraví díly každý zvlášť (obklad, pásy, zakončení), přečte díly a nechá si
// nakreslit řez. Skladba se mění jen příkazem; sdílený typ se nejdřív zkopíruje.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-ai-2-rozhodnuti C7 / K2';

interface PartRow {
  id: string;
  kind: string;
  materialId: string | null;
  thickness?: number;
  lines?: number;
  treads?: number;
  risers?: number;
  pieces: number;
  head?: { shape: string; depth: number; length: number };
}
interface Parts {
  typeId: string;
  shared: boolean;
  assembly: { key: string | null; name: string } | null;
  parts: PartRow[];
}

describe(`AI scénář: ${P} – skladba z knihovny, díly zvlášť, zakončení`, () => {
  it(`${P}: library → setAssembly (Z3) → setPart → parts → setAssembly obklad → render`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [stairId] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
      width: 1000,
    });
    const id = must(stairId);

    const lib = c.ai.call<{ key: string; parts: { kind: string }[] }[]>('stairAssembly.library', {});
    expect(lib.map((a) => a.key)).toEqual([
      'zb-deska',
      'zb-deska-obklad',
      'bocnice',
      'stredove-pasy',
      'vretenove',
    ]);

    // Z3: dva ocelové pásy pod stupni, dřevěné stupnice bez podstupnic, pásy nahoře na nosnou desku.
    c.ai.call('stair.setAssembly', {
      stairId: id,
      from: 'stredove-pasy',
      parts: [{ part: 'stringer', head: { shape: 'horizontal', depth: 100, length: 150 } }],
    });
    let r = c.ai.call<Parts>('stair.parts', { stairId: id });
    expect(r.assembly?.key).toBe('stredove-pasy');
    expect(r.parts.map((p) => [p.id, p.kind])).toEqual([
      ['stringer', 'stringer'],
      ['tread', 'tread'],
    ]);
    expect(must(r.parts[0]).lines).toBe(2);
    expect(must(r.parts[0]).head).toEqual({ shape: 'horizontal', depth: 100, length: 150 });
    expect(must(r.parts[1]).treads).toBe(17);

    // Díl zvlášť: tři pásy blíž k okrajům; stupnice se nezmění.
    c.ai.call('stair.setPart', { stairId: id, part: 'stringer', count: 3, offset: 100 });
    r = c.ai.call<Parts>('stair.parts', { stairId: id });
    expect(must(r.parts[0]).lines).toBe(3);
    expect(must(r.parts[1]).thickness).toBe(40);

    // Monolit s dřevěným obkladem: obklad zvlášť (tloušťka), deska beze změny.
    c.ai.call('stair.setAssembly', { stairId: id, from: 'zb-deska-obklad' });
    c.ai.call('stair.setPart', { stairId: id, part: 'tread', thickness: 30 });
    r = c.ai.call<Parts>('stair.parts', { stairId: id });
    expect(r.parts.find((p) => p.id === 'body')?.thickness).toBe(150);
    expect(r.parts.find((p) => p.id === 'tread')?.thickness).toBe(30);
    expect(r.parts.find((p) => p.id === 'riser')?.risers).toBe(18);

    // Čitelná chyba: díl tělesa nemá přesah stupnice.
    const bad = c.ai.raw('stair.setPart', { stairId: id, part: 'body', nosing: 20 });
    expect(bad.error?.message).toMatch(/nemá nosing/);

    const img = c.ai.call<{ svg: string }>('drawing.render', { stairId: id, kind: 'section' });
    expect(img.svg).toContain('<svg');
  });
});
