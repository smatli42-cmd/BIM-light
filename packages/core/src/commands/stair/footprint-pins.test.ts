// Přepnutí lomu a připíchnuté hodnoty (navrh-schodiste-2 2.3; fronta K1c-1): počet výšek ramene a výška
// podesty, které sloučením nebo rozdělením zón ztratí smysl, se ohlásí – nikdy potichu.
import { describe, expect, it } from 'vitest';
import { must, start } from '../../ai/scenario-helpers.ts';
import type { StairZone } from '../../stair/footprint.ts';

const P = 'navrh-schodiste-2 2.3 / připíchnuté hodnoty při přepnutí lomu (fronta K1c-1)';

function lStair() {
  const c = start();
  c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id] = c.ai.call<string[]>('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'L-landing',
    origin: { x: 0, y: 0 },
    direction: 0,
    turn: 'left',
    width: 1000,
  });
  // stair.get přidává k zóně její pořadí – do stopy se vrací jen uložená pole.
  const zones = () =>
    c.ai
      .call<{ zones: (StairZone & { zone: number })[] }>('stair.get', { stairId: must(id) })
      .zones.map((z) =>
        z.kind === 'flight'
          ? { kind: z.kind, left: z.left, right: z.right, risers: z.risers }
          : { kind: z.kind, outline: z.outline, level: z.level },
      ) as StairZone[];
  const turn = (as: string) => c.ai.raw('stair.setFootprint', { stairId: must(id), turn: 1, as });
  const set = (z: StairZone[]) => c.ai.call('stair.setFootprint', { stairId: must(id), zones: z });
  return { zones, turn, set };
}

describe(P, () => {
  it(`${P}: podesta → zabíhavé stupně ohlásí zrušenou výšku podesty a počet výšek ramene`, () => {
    const s = lStair();
    const [a, l, b] = s.zones() as [StairZone, StairZone, StairZone];
    s.set([{ ...a, risers: 9 } as StairZone, { ...l, level: 1500 } as StairZone, b]);
    const notes = (s.turn('winders').notes ?? []).join(' ');
    expect(notes).toMatch(/výška podesty 1500 mm/);
    expect(notes).toMatch(/počet výšek ramene 9/);
  });

  it(`${P}: oba připíchnuté počty se sečtou bez hlášky; zpět na podestu se součet ohlásí`, () => {
    const s = lStair();
    const [a, l, b] = s.zones() as [StairZone, StairZone, StairZone];
    s.set([
      { ...a, risers: 9 } as StairZone,
      { ...l, level: null } as StairZone,
      { ...b, risers: 9 } as StairZone,
    ]);
    expect(s.turn('winders').notes ?? []).toEqual([]);
    expect(s.zones()[0]).toMatchObject({ risers: 18 });
    expect((s.turn('landing').notes ?? []).join(' ')).toMatch(/počet výšek ramene 18/);
  });

  it(`${P}: bez připíchnutých hodnot nehlásí nic`, () => {
    const s = lStair();
    expect(s.turn('winders').notes ?? []).toEqual([]);
  });
});
