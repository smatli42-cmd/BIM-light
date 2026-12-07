// Lom podesta ↔ zabíhavé stupně u hotového schodiště (etapa K1c; Archicad zalomení, Revit Landing / Winder).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { DEFAULT_DIVISION, type StairZone } from './footprint.ts';
import { drawnZones, nextFlight, type DrawnFlight, type DrawSettings } from './footprint-draw.ts';
import { setTurnKind, stairTurns } from './footprint-turn.ts';
import { stairSkeleton } from './skeleton.ts';

const N = 'navrh-schodiste-2 / 2.3, K1c';
const SET: DrawSettings = { width: 1000, lineAt: 'center', landingDepth: 1000, gap: 200, corner: 'landing' };

/** Ramena z kliků (osa čáry) – jako nástroj. */
function draw(clicks: Vec2[], set = SET, corner = set.corner): StairZone[] {
  const fl: DrawnFlight[] = [];
  for (const c of clicks.slice(1)) {
    const f = nextFlight(fl[fl.length - 1] ?? null, clicks[0] as Vec2, c, set, null);
    if (f) fl.push(f);
  }
  return drawnZones(fl, corner);
}

const ok = (z: StairZone[] | string): StairZone[] => {
  if (typeof z === 'string') throw new Error(z);
  return z;
};
const skel = (zones: StairZone[], height = 3000) => {
  const s = stairSkeleton({
    zones,
    division: DEFAULT_DIVISION,
    steps: {},
    bottom: 0,
    height,
    riserMax: 175,
    winderMethod: 'proportional',
    winderMin: 130,
  });
  if (typeof s === 'string') throw new Error(s);
  return s;
};
const landingArea = (z: StairZone[]) => {
  const l = z.find((x) => x.kind === 'landing');
  return l && l.outline !== 'auto' ? Math.abs(signedArea(l.outline)) : 0;
};

const L = [vec(0, 0), vec(2500, 0), vec(2500, 2500)];
const U = [vec(0, 0), vec(2500, 0), vec(0, 1200)];

describe(`${N}: lomy stopy`, () => {
  it(`${N}: L s podestou má jeden lom „landing“, po přepnutí jeden lom „winders“ v jedné zóně`, () => {
    const zones = draw(L);
    expect(stairTurns(zones).map((t) => [t.turn, t.kind, t.zones])).toEqual([[1, 'landing', [0, 1, 2]]]);
    const w = ok(setTurnKind(zones, 1, 'winders'));
    expect(w.map((z) => z.kind)).toEqual(['flight']);
    expect(stairTurns(w).map((t) => [t.kind, t.zones])).toEqual([['winders', [0]]]);
    // Stejné jako zalomení „zabíhavé“ při kreslení.
    expect(w).toEqual(draw(L, SET, 'winders'));
    const s = skel(w);
    expect(s.flights).toHaveLength(1);
    expect(s.flights[0]!.narrowest!).toBeGreaterThanOrEqual(130);
  });

  it(`${N}: zabíhavé → podesta vrátí rameno, čtvercovou podestu a rameno (zpět a znovu dá totéž)`, () => {
    const w = ok(setTurnKind(draw(L), 1, 'winders'));
    const back = ok(setTurnKind(w, 1, 'landing'));
    expect(back.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
    expect(landingArea(back)).toBeCloseTo(1000 * 1000, 0);
    expect(skel(back).landings).toHaveLength(1);
    expect(ok(setTurnKind(back, 1, 'winders'))).toEqual(w);
  });

  it(`${N}: U se zrcadlem 200 – zabíhavá zóna s vnějším okrajem přes zadní hranu podesty, vnitřním přes zrcadlo`, () => {
    const zones = draw(U);
    const w = ok(setTurnKind(zones, 1, 'winders'));
    expect(w).toHaveLength(1);
    const f = w[0] as StairZone & { kind: 'flight' };
    // Lom doleva: vnější = pravý okraj (dva rohy v hloubce podesty), vnitřní = levý přes zrcadlo.
    expect(f.right).toHaveLength(4);
    expect(f.left).toHaveLength(4);
    expect(Math.max(...f.right.map((p) => p.x))).toBeCloseTo(3500, 6);
    expect(skel(w).flights[0]!.narrowest!).toBeGreaterThanOrEqual(130);
    const back = ok(setTurnKind(w, 1, 'landing'));
    expect(landingArea(back)).toBeCloseTo(landingArea(zones), 0);
  });

  it(`${N}: U bez zrcadla – vnitřní okraj se otočí v jednom bodě a zabíhavé stupně jdou postavit`, () => {
    const zones = draw(U, { ...SET, gap: 0 });
    const w = ok(setTurnKind(zones, 1, 'winders'));
    const f = w[0] as StairZone & { kind: 'flight' };
    expect(f.left).toHaveLength(3);
    expect(skel(w).flights[0]!.narrowest!).toBeGreaterThanOrEqual(130);
  });

  it(`${N}: rovná mezipodesta zabíhavé stupně nedostane, neexistující lom se odmítne`, () => {
    const zones = draw([vec(0, 0), vec(2500, 0), vec(5000, 0)]);
    expect(setTurnKind(zones, 1, 'winders')).toMatch(/rovném lomu/);
    expect(setTurnKind(zones, 3, 'landing')).toMatch(/neexistuje/);
  });
});
