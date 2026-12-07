import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { DEFAULT_DIVISION, footprintError, type StairZone } from './footprint.ts';
import { drawnZones, nextFlight, type DrawnFlight } from './footprint-draw.ts';
import { dragFootprintGrip, footprintGrips, type FootprintGrip } from './footprint-grips.ts';
import { slabParts } from './prism.ts';
import { stairSkeleton } from './skeleton.ts';

const N = 'navrh-schodiste-2';

/** L: rameno 9 × 296 po +x (čára vlevo), podesta v rohu, rameno 7 × 296 po +y. */
function lShape(): StairZone[] {
  const set = { width: 1000, lineAt: 'left', landingDepth: 1000, gap: 0, corner: 'landing' } as const;
  const fl: DrawnFlight[] = [];
  for (const c of [vec(2664, 0), vec(3000, 7 * 296)]) {
    const f = nextFlight(fl[fl.length - 1] ?? null, vec(0, 0), c, set, null);
    if (f) fl.push(f);
  }
  return drawnZones(fl, 'landing');
}

const grip = (zones: StairZone[], zone: number, kind: FootprintGrip['kind']) => {
  const g = footprintGrips(zones).find((x) => x.zone === zone && x.kind === kind);
  if (!g) throw new Error('úchop');
  return g;
};
const drag = (zones: StairZone[], g: FootprintGrip, to: Vec2) => {
  const r = dragFootprintGrip(zones, g, to);
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const sk = (zones: StairZone[], going: number | 'fit' = 'fit') => {
  const r = stairSkeleton({
    zones,
    division: { ...DEFAULT_DIVISION, going },
    steps: {},
    bottom: 0,
    height: 3000,
    riserMax: 170,
    winderMethod: 'proportional',
    winderMin: 130,
  });
  if (typeof r === 'string') throw new Error(r);
  return r;
};

describe('úchopy hranic hotového schodiště (navrh-schodiste-2 2.3, U6 bod 4, E3)', () => {
  it(`${N} / 2.3 úchopy: rameno konec, začátek, levý a pravý okraj; podesta po bodech obrysu`, () => {
    const g = footprintGrips(lShape());
    expect(g.filter((x) => x.zone === 0).map((x) => x.kind)).toEqual(['start', 'end', 'left', 'right']);
    expect(g.filter((x) => x.kind === 'outline')).toHaveLength(4);
  });

  it(`${N} / E3 konec ramene, b přizpůsobit: stupně se natáhnou, podesta se zmenší a zůstane obdélníkem`, () => {
    const z = lShape();
    const out = drag(z, grip(z, 0, 'end'), vec(2964, 300));
    const f = out[0];
    if (f?.kind !== 'flight') throw new Error('rameno');
    expect(f.left[1]).toEqual(vec(2964, 0));
    const l = out[1];
    if (l?.kind !== 'landing' || l.outline === 'auto') throw new Error('podesta');
    expect(Math.min(...l.outline.map((p) => p.x))).toBeCloseTo(2964);
    expect(footprintError(out)).toBeNull();
    // Základ 25: druhé rameno stojí.
    expect(out[2]).toEqual(z[2]);
    expect(sk(out).flights[0]?.going).toBeCloseTo(2964 / 9);
  });

  it(`${N} / E3 konec ramene, b pevné: stupně zůstanou, roste vodorovný kus (podesta)`, () => {
    const z = lShape();
    const out = drag(z, grip(z, 0, 'end'), vec(2964, 0));
    const s = sk(out, 296);
    expect(s.flights[0]?.going).toBe(296);
    expect(s.landings.some((l) => l.zone === -1)).toBe(true);
  });

  it(`${N} / 2.3 levý okraj: šířka ramene se změní, sousední podesta se rozšíří, ostatní stojí`, () => {
    const z = lShape();
    const out = drag(z, grip(z, 0, 'left'), vec(1000, 200));
    const f = out[0];
    if (f?.kind !== 'flight') throw new Error('rameno');
    expect(f.left).toEqual([vec(0, 200), vec(2664, 200)]);
    expect(f.right).toEqual(z[0]?.kind === 'flight' ? z[0].right : []);
    const l = out[1];
    if (l?.kind !== 'landing' || l.outline === 'auto') throw new Error('podesta');
    expect(Math.max(...l.outline.map((p) => p.y))).toBeCloseTo(200);
  });

  it(`${N} / 2.3 bod obrysu podesty: hýbe se jen ten bod`, () => {
    const z = lShape();
    const g = footprintGrips(z).filter((x) => x.kind === 'outline')[1] as FootprintGrip;
    const out = drag(z, g, vec(g.point.x + 300, g.point.y));
    const l = out[1];
    if (l?.kind !== 'landing' || l.outline === 'auto') throw new Error('podesta');
    expect(l.outline[1]).toEqual(vec(g.point.x + 300, g.point.y));
    expect(out[0]).toEqual(z[0]);
  });
});

describe('obrys podesty U při tažení konce ramene (navrh-schodiste-2 2.3, základ 25)', () => {
  const flight = (x0: number, x1: number, y0: number, y1: number): StairZone => ({
    kind: 'flight',
    left: [vec(x0, y1), vec(x1, y1)],
    right: [vec(x0, y0), vec(x1, y0)],
    risers: null,
  });
  // Z1: rameno po +x (y 0–1000), podesta 2200–3300 × 0–2100, rameno zpět (y 1100–2100).
  const z1: StairZone[] = [
    flight(0, 2200, 0, 1000),
    { kind: 'landing', outline: [vec(2200, 0), vec(3300, 0), vec(3300, 2100), vec(2200, 2100)], level: null },
    {
      kind: 'flight',
      left: [vec(2200, 1100), vec(0, 1100)],
      right: [vec(2200, 2100), vec(0, 2100)],
      risers: null,
    },
  ];
  /** Obrys podesty od nejlevějšího dolního bodu (pořadí bodů zůstane). */
  const outline = (z: StairZone[]) => {
    const l = z[1];
    if (l?.kind !== 'landing' || l.outline === 'auto') throw new Error('podesta');
    const o = l.outline;
    const i = o.reduce(
      (b, p, k) =>
        p.x < (o[b] as Vec2).x - 0.1 || (Math.abs(p.x - (o[b] as Vec2).x) < 0.1 && p.y < (o[b] as Vec2).y)
          ? k
          : b,
      0,
    );
    return [...o.slice(i), ...o.slice(0, i)];
  };

  it(`${N} / 2.3 delší první rameno: podesta dostane zub, druhé rameno stojí a dál se jí dotýká`, () => {
    const out = drag(z1, grip(z1, 0, 'end'), vec(2500, 500));
    expect(outline(out)).toEqual([
      vec(2200, 1000),
      vec(2500, 1000),
      vec(2500, 0),
      vec(3300, 0),
      vec(3300, 2100),
      vec(2200, 2100),
    ]);
    expect(out[2]).toEqual(z1[2]);
    expect(footprintError(out)).toBeNull();
  });

  it(`${N} / 2.3 kratší první rameno: podesta vyplní uvolněné místo`, () => {
    const out = drag(z1, grip(z1, 0, 'end'), vec(2000, 500));
    expect(outline(out)).toEqual([
      vec(2000, 0),
      vec(3300, 0),
      vec(3300, 2100),
      vec(2200, 2100),
      vec(2200, 1000),
      vec(2000, 1000),
    ]);
  });

  it(`${N} / K1c začátek druhého ramene U přes podestu: zub na straně druhého ramene, první stojí`, () => {
    const g = grip(z1, 2, 'start');
    expect(g.point).toEqual(vec(2200, 1600));
    const into = drag(z1, g, vec(2500, 1600));
    expect(outline(into)).toEqual([
      vec(2200, 0),
      vec(3300, 0),
      vec(3300, 2100),
      vec(2500, 2100),
      vec(2500, 1100),
      vec(2200, 1100),
    ]);
    expect(into[0]).toEqual(z1[0]);
    expect(footprintError(into)).toBeNull();
    expect(sk(into).flights.map((f) => f.risers)).toHaveLength(2);
    const back = drag(z1, g, vec(1900, 1600));
    expect(outline(back)).toEqual([
      vec(1900, 1100),
      vec(2200, 1100),
      vec(2200, 0),
      vec(3300, 0),
      vec(3300, 2100),
      vec(1900, 2100),
    ]);
    expect(back[0]).toEqual(z1[0]);
    expect(footprintError(back)).toBeNull();
  });

  it(`${N} / 2.3 vnější bok ramene: podesta se rozšíří s ním, vnitřní bok podestu nemění`, () => {
    const out = drag(z1, grip(z1, 0, 'right'), vec(1000, -200));
    expect(outline(out)).toEqual([vec(2200, -200), vec(3300, -200), vec(3300, 2100), vec(2200, 2100)]);
    const inner = drag(z1, grip(z1, 0, 'left'), vec(1000, 900));
    expect(outline(inner)).toEqual(outline(z1));
  });
});

describe('podesta se zubem v tělesech (navrh-schodiste-2 2.3)', () => {
  it(`${N} / 2.3 nekonvexní obrys podesty se ve 3D a řezu rozloží na konvexní desky`, () => {
    const o = [
      vec(2200, 1000),
      vec(2500, 1000),
      vec(2500, 0),
      vec(3300, 0),
      vec(3300, 2100),
      vec(2200, 2100),
    ];
    const parts = slabParts('landing:1', o, -200, 0);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0]?.key).toBe('landing:1');
    expect(parts[1]?.key).toBe('landing:1:2');
  });
});
