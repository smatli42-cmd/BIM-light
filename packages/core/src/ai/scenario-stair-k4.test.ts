// AI scénář – oblouky, etapa K4a (navrh-schodiste-ai-2 tabulka etap K4): točité schodiště předvolbou
// (createPreset › curved, radius, sweep), stair.get ukáže oblouk ramene, kontrola nejužšího stupně u zrcadla;
// rameno po oblouku zadané zónou (arc { center, sweep }) za přímým ramenem a podestou; tažení úhlu = setFootprint.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-ai-2 K4';

interface Flight {
  risers: number;
  going: number;
  winders: boolean;
  narrowest: number | null;
  arc?: { center: { x: number; y: number }; sweep: number; inner: number; outer: number; walkRadius: number };
}
interface Get {
  zones: { kind: string; arc?: { sweep: number } | null }[];
  flights: Flight[];
}
interface Finding {
  key: string;
  text: string;
}

describe(`AI scénář: ${P} – točité a rameno po oblouku`, () => {
  it(`${P}: točité předvolbou – oblouk v stair.get, b po tětivě, nejužší stupeň, změna úhlu stopou`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'curved',
      origin: { x: 2000, y: 0 },
      direction: 90,
      turn: 'left',
      width: 900,
      radius: 400,
    });
    const get = () => c.ai.call<Get>('stair.get', { stairId: id });
    const f = must(get().flights[0]);
    expect(f.winders).toBe(true);
    expect(f.arc).toMatchObject({ inner: 400, outer: 1300, walkRadius: 900 });
    expect(f.arc?.sweep).toBeGreaterThan(200);
    expect(f.narrowest).toBeGreaterThan(0);
    const zone = must(get().zones[0]);
    expect(zone.arc?.sweep).toBe(f.arc?.sweep);

    // Úhel 300° stopou: stupně se zúží (b po tětivě na výstupní čáře), kontrola je ohlásí, nic nebrání zápisu.
    const { zone: _n, ...z } = c.ai.call<{ zones: Record<string, unknown>[] }>('stair.get', { stairId: id })
      .zones[0]!;
    c.ai.call('stair.setFootprint', {
      stairId: id,
      zones: [{ ...z, arc: { ...(z['arc'] as object), sweep: 240 } }],
    });
    const g = must(get().flights[0]);
    expect(g.arc?.sweep).toBe(240);
    expect(g.going).toBeLessThan(f.going);
    const [check] = c.ai.call<{ findings: Finding[] }[]>('stair.check', { stairId: id });
    expect(check?.findings.some((x) => x.key === 'step' || x.key === 'going' || x.key === 'tread')).toBe(
      true,
    );
  });

  it(`${P}: rameno po oblouku zónou za přímým ramenem a podestou; víc než otáčka se odmítne`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const footprint = [
      {
        kind: 'flight',
        left: [
          { x: 0, y: 0 },
          { x: 0, y: 2400 },
        ],
        right: [
          { x: 1000, y: 0 },
          { x: 1000, y: 2400 },
        ],
      },
      {
        kind: 'landing',
        outline: [
          { x: 0, y: 2400 },
          { x: 1000, y: 2400 },
          { x: 1000, y: 3400 },
          { x: 0, y: 3400 },
        ],
      },
      {
        kind: 'flight',
        left: [
          { x: 1000, y: 3400 },
          { x: 1000, y: 3400 },
        ],
        right: [
          { x: 1000, y: 2400 },
          { x: 1000, y: 2400 },
        ],
        arc: { center: { x: 1000, y: 1800 }, sweep: -90 },
      },
    ];
    const [id] = c.ai.call<string[]>('stair.create', { storeyId: c.storeyId, footprint });
    const get = c.ai.call<Get>('stair.get', { stairId: id });
    expect(get.flights).toHaveLength(2);
    expect(get.flights.reduce((a, x) => a + x.risers, 0)).toBe(18);
    expect(get.flights[1]?.arc?.sweep).toBe(-90);
    const bad = { ...footprint[2], arc: { center: { x: 1000, y: 1800 }, sweep: -400 } };
    expect(() =>
      c.ai.call('stair.setFootprint', { stairId: id, zones: [footprint[0], footprint[1], bad] }),
    ).toThrow();
  });
});
