// Zabíhavá zóna ze dvou obecných okrajů (etapa K1c; navrh-schodiste-2 část 2.4 bod 3, doplněk E8; ČSN 73 4130 –
// výstupní čára od vnějšího okraje, b na výstupní čáře, kosý stupeň v nejužším místě ≥ 130 mm).
import { describe, expect, it } from 'vitest';
import { dist, vec, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';
import { DEFAULT_DIVISION, footprintError, type StairZone } from './footprint.ts';
import { stairSkeleton, type StairSkeleton } from './skeleton.ts';
import { buildWalk, walkAt } from './walk.ts';
import { chordStations, fitChord, walkFromEdges } from './walk-edges.ts';

const N = 'navrh-schodiste-2 / 2.4 bod 3';
const CSN = 'ČSN 73 4130';

/** Zóna z osy a šířky (dnešní zabíhavé schodiště z čáry). */
const fromAxis = (c: Vec2[], w = 1000): StairZone => ({
  kind: 'flight',
  left: offsetPolyline(c, w / 2),
  right: offsetPolyline(c, -w / 2),
  risers: null,
});
const L_AXIS = [vec(0, 0), vec(3000, 0), vec(3000, 3000)];

function skel(zone: StairZone, height = 2800, walkline = DEFAULT_DIVISION.walkline): StairSkeleton {
  const s = stairSkeleton({
    zones: [zone],
    division: { ...DEFAULT_DIVISION, walkline },
    steps: {},
    bottom: 0,
    height,
    riserMax: 175,
    winderMethod: 'proportional',
    winderMin: 130,
  });
  if (typeof s === 'string') throw new Error(s);
  return s;
}

/** Hrany jdou po obou okrajích dopředu (stupně se nekříží) a nejužší stupeň drží mez. */
function sound(s: StairSkeleton) {
  const f = s.flights[0]!;
  expect(f.narrowest).not.toBeNull();
  expect(f.narrowest!).toBeGreaterThanOrEqual(130 - 1e-6);
  for (const o of s.steps.flatMap((x) => (x.outline ? [x.outline] : [])))
    expect(o.length).toBeGreaterThanOrEqual(4);
}

describe(`${N}: výstupní čára ze dvou okrajů`, () => {
  it(`${N}: okraje stálé šířky dají stejnou čáru jako dosavadní výpočet z osy (oblouk kolem vnitřního rohu)`, () => {
    const z = fromAxis(L_AXIS) as StairZone & { kind: 'flight' };
    const a = walkFromEdges(z.left, z.right);
    const b = buildWalk(L_AXIS, 1000);
    if (typeof a === 'string' || typeof b === 'string') throw new Error('čára');
    expect(a.length).toBeCloseTo(b.length, 6);
    expect(a.offset).toBeCloseTo(-100, 6);
    expect(a.turns.map((t) => [t.side, t.from, t.to])).toEqual(b.turns.map((t) => [t.side, t.from, t.to]));
  });

  it(`navrh-schodiste-2 / E8: b v oblouku po tětivě – sousední dělicí body jsou od sebe přesně b`, () => {
    const z = fromAxis(L_AXIS) as StairZone & { kind: 'flight' };
    const w = walkFromEdges(z.left, z.right);
    if (typeof w === 'string') throw new Error(w);
    const b = fitChord(w, 18);
    const st = chordStations(w, 18, b);
    expect(st[18]).toBeCloseTo(w.length, 4);
    const pts = st.map((s) => walkAt(w, s).p);
    for (let k = 1; k < pts.length; k++) expect(dist(pts[k]!, pts[k - 1]!)).toBeCloseTo(b, 4);
    // Tětiva je kratší než oblouk: b < délka / n.
    expect(b).toBeLessThan(w.length / 18);
  });

  it(`${CSN}: poloha čáry podle division.walkline (nález K1a-3) – 300 od levého okraje místo normy`, () => {
    const z = fromAxis(L_AXIS) as StairZone & { kind: 'flight' };
    const w = walkFromEdges(z.left, z.right, { from: 'left', offset: 300 });
    if (typeof w === 'string') throw new Error(w);
    expect(w.offset).toBeCloseTo(200, 6);
    const s = skel(z, 2800, { from: 'left', offset: 300 });
    expect(dist(s.flights[0]!.walk[0]!, vec(0, 200))).toBeLessThan(1e-6);
  });
});

describe(`${N}: zabíhavá zóna s obecnými okraji`, () => {
  it(`${N}: dnešní L – stupně a b jako dosud, nejužší stupeň ≥ 130`, () => {
    const s = skel(fromAxis(L_AXIS));
    expect(s.flights[0]!.treads).toBe(15);
    sound(s);
  });

  it(`${N}: okraje s různým počtem lomů – vnější roh zkosený (4 body), vnitřní jeden roh (3 body)`, () => {
    const zone: StairZone = {
      kind: 'flight',
      left: [vec(0, 500), vec(2500, 500), vec(2500, 3000)],
      right: [vec(0, -500), vec(3000, -500), vec(3500, 0), vec(3500, 3000)],
      risers: null,
    };
    expect(footprintError([zone])).toBeNull();
    const s = skel(zone);
    sound(s);
    // Poslední hrana leží na konci zóny (b = délka / stupnic po tětivě).
    const last = s.flights[0]!.edges.at(-1)!;
    expect(last[0].y).toBeCloseTo(3000, 3);
    expect(last[1].y).toBeCloseTo(3000, 3);
  });

  it(`${N}: U bez zrcadla – vnitřní okraj se otočí v jednom bodě, vnější má dva rohy`, () => {
    const zone: StairZone = {
      kind: 'flight',
      left: [vec(0, 1000), vec(2500, 1000), vec(0, 1000)],
      right: [vec(0, 0), vec(3500, 0), vec(3500, 2000), vec(0, 2000)],
      risers: null,
    };
    const s = skel(zone, 3000);
    sound(s);
    expect(s.flights[0]!.risers).toBe(18);
  });

  it(`${N}: lom pod libovolným úhlem (120°) a dvě ramena různé délky`, () => {
    const c = [
      vec(0, 0),
      vec(2600, 0),
      vec(2600 - 2000 * Math.cos(Math.PI / 3), 2000 * Math.sin(Math.PI / 3)),
    ];
    const s = skel(fromAxis(c));
    sound(s);
  });
});
