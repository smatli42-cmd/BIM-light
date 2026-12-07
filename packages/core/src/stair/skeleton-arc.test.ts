import { describe, expect, it } from 'vitest';
import { cross, dist, sub, vec, type Vec2 } from '../geometry/index.ts';
import { stairSteps } from './calc.ts';
import { arcZone, DEFAULT_DIVISION, footprintError, mapZones, type StairZone } from './footprint.ts';
import { arcPresetZone } from './presets-arc.ts';
import { walklineCurved } from './skeleton-arc.ts';
import { skeletonLayout } from './skeleton-layout.ts';
import { stairSkeleton, type SkeletonInput, type StairSkeleton } from './skeleton.ts';

const N = 'navrh-schodiste-2 / K4';
const C = vec(0, 0);

/** Točité doleva: vnitřní poloměr ri, vnější ro, začátek na paprsku +x, úhel sweep. */
const curved = (ri: number, ro: number, sweep: number): StairZone =>
  sweep > 0
    ? arcZone({ center: C, sweep }, vec(ri, 0), vec(ro, 0), null)
    : arcZone({ center: C, sweep }, vec(ro, 0), vec(ri, 0), null);

const input = (zones: StairZone[], over: Partial<SkeletonInput> = {}): SkeletonInput => ({
  zones,
  division: DEFAULT_DIVISION,
  steps: {},
  bottom: 0,
  height: 3000,
  riserMax: 190,
  winderMethod: 'proportional',
  winderMin: 130,
  ...over,
});

const sk = (zones: StairZone[], over: Partial<SkeletonInput> = {}): StairSkeleton => {
  const s = stairSkeleton(input(zones, over));
  if (typeof s === 'string') throw new Error(s);
  return s;
};

const area = (p: readonly Vec2[]) =>
  p.reduce((s, q, i) => s + cross(q, p[(i + 1) % p.length] as Vec2), 0) / 2;

/** Nekříží se žádné dvě nesousední hrany obrysu (jednoduchý mnohoúhelník). */
function simple(p: readonly Vec2[]): boolean {
  const n = p.length;
  const seg = (i: number) => [p[i] as Vec2, p[(i + 1) % n] as Vec2] as const;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b] = seg(i);
      const [c, d] = seg(j);
      const d1 = cross(sub(b, a), sub(c, a));
      const d2 = cross(sub(b, a), sub(d, a));
      const d3 = cross(sub(d, c), sub(a, c));
      const d4 = cross(sub(d, c), sub(b, c));
      if (d1 * d2 < -1e-6 && d3 * d4 < -1e-6) return false;
    }
  return true;
}

describe(`${N}: rameno po oblouku – kostra`, () => {
  it(`${N}: točité 270° doleva – hrany na paprscích, stupně klíny se stejným b na výstupní čáře`, () => {
    const s = sk([curved(400, 1300, 270)]);
    const f = s.flights[0]!;
    expect(f.winders).toBe(true);
    expect(f.arc?.walk).toBeCloseTo(1300 - walklineCurved(900), 6);
    for (const [l, r] of f.edges) {
      expect(Math.abs(cross(sub(l, C), sub(r, C)))).toBeLessThan(1e-6);
      expect(dist(l, C)).toBeCloseTo(400, 6);
      expect(dist(r, C)).toBeCloseTo(1300, 6);
    }
    const goings = s.steps.flatMap((x) => (x.going === null ? [] : [x.going]));
    expect(goings.length).toBe(f.treads);
    for (const g of goings) expect(g).toBeCloseTo(goings[0]!, 6);
    // b po tětivě (E8) = 2 rw sin(Δθ / 2).
    const dth = ((270 / f.treads) * Math.PI) / 180;
    expect(goings[0]).toBeCloseTo(2 * 900 * Math.sin(dth / 2), 6);
  });

  it(`${N}: obrysy stupňů uzavřené, jednoduché, kladné a dohromady vyplní výseč`, () => {
    for (const sweep of [270, -200, 360]) {
      const s = sk([curved(300, 1200, sweep)]);
      const outlines = s.steps.flatMap((x) => (x.outline ? [x.outline] : []));
      let sum = 0;
      for (const o of outlines) {
        expect(o.length).toBeGreaterThanOrEqual(4);
        expect(simple(o)).toBe(true);
        expect(area(o)).toBeGreaterThan(0); // pravý okraj dopředu, levý zpět = proti směru hodin… u obou směrů
        sum += Math.abs(area(o));
      }
      const ring = (Math.PI * (1200 ** 2 - 300 ** 2) * Math.abs(sweep)) / 360;
      expect(Math.abs(sum - ring) / ring).toBeLessThan(0.002);
    }
  });

  it(`${N}: výšky nášlapů rostou monotónně od nástupu k výstupu, součet výšek = H`, () => {
    const s = sk([curved(500, 1400, -300)]);
    const z = s.steps.map((x) => x.z);
    z.forEach((v, i) => i > 0 && expect(v).toBeGreaterThan(z[i - 1]!));
    expect(z[z.length - 1]).toBeCloseTo(3000, 6);
    expect(s.steps.reduce((a, x) => a + x.rise, 0)).toBeCloseTo(3000, 6);
  });

  it(`${N}: výstupní čára – do 1 100 mm 400 od vnějšího okraje (užší v ose), širší 300 od vnitřního`, () => {
    expect(walklineCurved(900)).toBe(400);
    expect(walklineCurved(700)).toBe(350);
    expect(walklineCurved(1500)).toBe(1200);
    const wide = sk([curved(500, 2000, 180)]).flights[0]!;
    expect(wide.arc?.walk).toBeCloseTo(800, 6);
    const axis = sk([curved(500, 1500, 180)], {
      division: { ...DEFAULT_DIVISION, walkline: { from: 'axis', offset: 100 } },
    }).flights[0]!;
    expect(axis.arc?.walk).toBeCloseTo(900, 6); // doleva = ke středu
  });

  it(`${N}: nejužší místo = tětiva na vnitřním okraji`, () => {
    const f = sk([curved(400, 1300, 270)]).flights[0]!;
    const dth = ((270 / f.treads) * Math.PI) / 180;
    expect(f.narrowest).toBeCloseTo(2 * 400 * Math.sin(dth / 2), 6);
  });

  it(`${N}: pevné b – stupně od začátku, zbytek úhlu je vodorovný (podesta), přečnívání se ohlásí`, () => {
    const s = sk([curved(400, 1300, 300)], { division: { ...DEFAULT_DIVISION, going: 200 } });
    for (const x of s.steps) if (x.going !== null) expect(x.going).toBeCloseTo(200, 6);
    expect(s.landings.some((l) => l.zone === -1)).toBe(true);
    const over = sk([curved(400, 1300, 120)], { division: { ...DEFAULT_DIVISION, going: 280 } });
    expect(over.flights[0]!.over).toBeGreaterThan(0);
  });

  it(`${N}: chyby tvaru – víc než dvě otáčky, malý vnitřní poloměr, prohozené okraje, hrana mimo paprsek`, () => {
    expect(footprintError([curved(400, 1300, 721)])).toMatch(/720/);
    expect(footprintError([curved(5, 900, 200)])).toMatch(/poloměr/);
    const swapped = arcZone({ center: C, sweep: 180 }, vec(1300, 0), vec(400, 0), null);
    expect(footprintError([swapped])).toMatch(/vnitřní/);
    const skew = arcZone({ center: C, sweep: 180 }, vec(400, 50), vec(1300, 0), null);
    expect(footprintError([skew])).toMatch(/polopřímce/);
    expect(footprintError([curved(400, 1300, 270)])).toBeNull();
  });

  it(`${N}: zrcadlení obrátí směr otáčení a zachová stupně`, () => {
    const z = [curved(400, 1300, 270)];
    const m = mapZones(z, (p) => vec(-p.x, p.y), true);
    expect(footprintError(m)).toBeNull();
    const [a, b] = [sk(z), sk(m)];
    expect(b.risers).toBe(a.risers);
    expect(b.flights[0]!.arc?.sweep).toBe(-270);
    expect(b.flights[0]!.going).toBeCloseTo(a.flights[0]!.going, 6);
  });

  it(`${N}: rozvržení – rameno po oblouku je obecné rameno (zabíhavé) s údaji oblouku`, () => {
    const s = sk([curved(400, 1300, 270)]);
    const { layout } = skeletonLayout(s, null);
    expect(layout.runs[0]!.winders).toBe(true);
    expect(layout.runs[0]!.arc?.inner).toBeCloseTo(400, 6);
    expect(layout.treads.length).toBe(s.flights[0]!.treads);
  });

  it(`${N}: předvolba točité – úhel z počtu stupnic a b, nástup ve středu první podstupnice`, () => {
    const steps = stairSteps(3000, 190, 220, 630);
    const z = arcPresetZone(
      { origin: vec(0, 0), direction: 90, turn: 'right', width: 900, radius: 400, sweep: null },
      steps,
    );
    if (typeof z === 'string') throw new Error(z);
    expect(footprintError([z])).toBeNull();
    const s = sk([z], { riserMax: 190 });
    expect(s.flights[0]!.going).toBeCloseTo(steps.tread, 0);
    expect(dist(s.flights[0]!.start, vec(0, 0))).toBeLessThan(0.2);
    expect(z.arc!.sweep).toBeLessThan(0);
    const big = arcPresetZone(
      { origin: vec(0, 0), direction: 0, turn: 'left', width: 600, radius: 20, sweep: null },
      steps,
    );
    expect(typeof big).toBe('string');
  });
});
