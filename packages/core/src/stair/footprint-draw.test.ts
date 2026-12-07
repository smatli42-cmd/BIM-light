import { describe, expect, it } from 'vitest';
import { vec, type Path } from '../geometry/index.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { flightStops, snapFlightLength } from './draw-stops.ts';
import { DEFAULT_DIVISION, footprintError } from './footprint.ts';
import {
  drawnZones,
  nextFlight,
  turnTowards,
  type DrawnFlight,
  type DrawSettings,
} from './footprint-draw.ts';
import { stairSkeleton } from './skeleton.ts';

const N = 'navrh-schodiste-2';
const SET: DrawSettings = { width: 1000, lineAt: 'left', landingDepth: 1000, gap: 0, corner: 'landing' };

/** Ramena z kliků (první bod + konce ramen). */
function draw(first: { x: number; y: number }, clicks: { x: number; y: number }[], set = SET) {
  const out: DrawnFlight[] = [];
  for (const c of clicks) {
    const f = nextFlight(out[out.length - 1] ?? null, first, c, set, null);
    if (f) out.push(f);
  }
  return out;
}

const skeleton = (zones: ReturnType<typeof drawnZones>) =>
  stairSkeleton({
    zones,
    division: DEFAULT_DIVISION,
    steps: {},
    bottom: 0,
    height: 3000,
    riserMax: 170,
    winderMethod: 'proportional',
    winderMin: 130,
  });

describe('kreslení stopy čárou (navrh-schodiste-2 2.3, C1, C4)', () => {
  it(`${N} / C4 hrana ramene je přesně v kliknutém bodě, čára na levém okraji`, () => {
    const [f] = draw(vec(0, 0), [vec(2520, 0)]);
    expect(f?.start).toEqual([vec(0, 0), vec(0, -1000)]);
    expect(f?.end[0]).toEqual(vec(2520, 0));
    expect(f?.end[1]).toEqual(vec(2520, -1000));
  });

  it(`${N} / 2.3 podesta v rohu do L vznikne sama, další rameno začne za ní`, () => {
    // Čára vlevo, rameno po +x, pak klik doprava (−y): čtverec 1000 × 1000 za koncem ramene.
    const fl = draw(vec(0, 0), [vec(2520, 0), vec(3000, -3800)]);
    expect(fl[1]?.turn).toBe('right');
    expect(fl[1]?.start).toEqual([vec(3520, -1000), vec(2520, -1000)]);
    const zones = drawnZones(fl, 'landing');
    expect(zones.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
    expect(footprintError(zones)).toBeNull();
    const sk = skeleton(zones);
    if (typeof sk === 'string') throw new Error(sk);
    expect(sk.landings[0]?.outline).toHaveLength(4);
  });

  it(`${N} / 2.4 ramena na celé stupně dají počty výšek k + 1 (18 = 10 + 8)`, () => {
    // h = 3000 / 18 = 166,7; b = 280: rameno 9 × 280 a 7 × 280.
    const fl = draw(vec(0, 0), [vec(2520, 0), vec(3020, 7 * 280)]);
    const sk = skeleton(drawnZones(fl, 'landing'));
    if (typeof sk === 'string') throw new Error(sk);
    expect(sk.flights.map((f) => f.risers)).toEqual([10, 8]);
    expect(sk.flights.every((f) => Math.abs(f.going - 280) < 0.01)).toBe(true);
  });

  it(`${N} / 2.3 zpět = U se zrcadlem: druhé rameno vedle prvního, podesta přes obě`, () => {
    const set = { ...SET, lineAt: 'center' as const, gap: 100 };
    const fl = draw(vec(0, 0), [vec(2520, 0), vec(500, 1600)], set);
    expect(fl[1]?.turn).toBe('u-left');
    expect(fl[1]?.dir.x).toBeCloseTo(-1);
    const zones = drawnZones(fl, 'landing');
    expect(footprintError(zones)).toBeNull();
    const l = zones[1];
    if (l?.kind !== 'landing' || l.outline === 'auto') throw new Error('podesta');
    const ys = l.outline.map((p) => p.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(2100);
    expect(skeleton(zones)).not.toBeTypeOf('string');
  });

  it(`${N} / 2.3 rovně = mezipodesta hloubky z nastavení`, () => {
    const fl = draw(vec(0, 0), [vec(2000, 0), vec(4000, 0)], { ...SET, landingDepth: 1200 });
    expect(fl[1]?.turn).toBe('straight');
    expect(fl[1]?.start[0].x).toBeCloseTo(3200);
  });

  it(`${N} / 2.3 zalomení „zabíhavé“ spojí rameno, roh a další rameno do jedné zóny`, () => {
    const fl = draw(vec(0, 0), [vec(2000, 0), vec(2500, 3000)], { ...SET, corner: 'winders' });
    const zones = drawnZones(fl, 'winders');
    expect(zones).toHaveLength(1);
    const z = zones[0];
    if (z?.kind !== 'flight') throw new Error('rameno');
    expect(z.left).toHaveLength(3);
    expect(z.right).toHaveLength(3);
    expect(footprintError(zones)).toBeNull();
  });

  it(`${N} / 2.3 druh lomu podle úhlu kliku od směru ramene`, () => {
    const end = [vec(0, 500), vec(0, -500)] as const;
    const d = vec(1, 0);
    expect(turnTowards(end, d, vec(1000, 200))).toBe('straight');
    expect(turnTowards(end, d, vec(100, 1000))).toBe('left');
    expect(turnTowards(end, d, vec(100, -1000))).toBe('right');
    expect(turnTowards(end, d, vec(-1000, -800))).toBe('u-right');
  });
});

describe('zarážky konce ramene (navrh-schodiste-2 E2)', () => {
  const face = (x: number): Path => ({ kind: 'line', start: vec(x, -5000), end: vec(x, 5000) });
  const geoms = [{ faces: { ref: face(3000), opp: face(3300) } }] as unknown as WallGeometry[];
  const start = [vec(0, 0), vec(0, -1000)] as const;

  it(`${N} / E2 konec ramene se chytá na líc stěny a hranu otvoru ve stropě`, () => {
    const hole = [vec(2000, -2000), vec(2600, -2000), vec(2600, 2000), vec(2000, 2000)];
    const stops = flightStops(start, vec(1, 0), geoms, [hole]);
    expect(stops.map((s) => [Math.round(s.length), s.label])).toContainEqual([3000, 'líc stěny']);
    expect(stops.map((s) => [Math.round(s.length), s.label])).toContainEqual([2000, 'hrana otvoru']);
    expect(snapFlightLength(2980, 280, stops, 50)).toEqual({ length: 3000, label: 'líc stěny' });
  });

  it(`${N} / E2 mimo zarážku se konec chytá na celé stupně (aspoň jeden)`, () => {
    expect(snapFlightLength(2700, 280, [], 50)).toEqual({ length: 2800, label: null });
    expect(snapFlightLength(40, 280, [], 10)).toEqual({ length: 280, label: null });
  });
});
