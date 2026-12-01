// Rozvržení ramen, podest a stupňů z osy (katalog-schodiste 13): v každém lomu podesta (rovný lom = mezipodesta
// hloubky `landingDepth`, pravoúhlý = čtverec šířky ramene); úseky mezi podestami jsou ramena. Stupně se
// plní do ramen v pořadí podle délky úseků; úsek mezi dvěma lomy kratší než jeden stupeň je jen podesta
// (U se zrcadlem). Co se nevejde, prodlouží poslední rameno (výstraha `overflow`). Nic se neukládá (základ 4).
import { add, dist, leftNormal, mul, type Vec2 } from '../geometry/index.ts';
import type { StairSteps } from './calc.ts';
import { isSquareTurn, segmentDirs } from './path.ts';

export interface StairRun {
  readonly index: number;
  /** Úsek osy. */
  readonly segment: number;
  /** Střed první podstupnice (nástup ramene) a směr výstupu. */
  readonly start: Vec2;
  readonly dir: Vec2;
  readonly treads: number;
  readonly risers: number;
  /** Úroveň nástupu ramene (mm nad ±0). */
  readonly zStart: number;
}

export interface StairLanding {
  readonly outline: readonly Vec2[];
  /** Horní líc podesty (mm nad ±0). */
  readonly z: number;
}

export interface StairTread {
  readonly run: number;
  /** Pořadí podstupnice od nástupu schodiště (1…). */
  readonly number: number;
  readonly outline: readonly Vec2[];
  /** Horní líc nášlapu. */
  readonly z: number;
}

export interface StairLayout {
  readonly runs: readonly StairRun[];
  readonly landings: readonly StairLanding[];
  readonly treads: readonly StairTread[];
  /** Stupně navíc, které se nevešly do čáry (prodlouží poslední rameno o overflow × b). */
  readonly overflow: number;
  /** Nevyužitá délka čáry na konci (mm). */
  readonly spare: number;
}

/** Obdélník osy od bodu a podél směru d (délka) × šířka w. */
export function stairBand(a: Vec2, d: Vec2, length: number, w: number): Vec2[] {
  const n = mul(leftNormal(d), w / 2);
  const b = add(a, mul(d, length));
  return [add(a, mul(n, -1)), add(b, mul(n, -1)), add(b, n), add(a, n)];
}

/** Kolik osy spotřebuje podesta ve vrcholu i (na každé straně). */
function landingHalf(dirs: readonly Vec2[], i: number, width: number, depth: number): number {
  const a = dirs[i - 1];
  const b = dirs[i];
  return a && b && isSquareTurn(a, b) ? width / 2 : depth / 2;
}

interface Seg {
  start: Vec2;
  dir: Vec2;
  from: number;
  avail: number;
  run: boolean;
  treads: number;
}

function segments(center: readonly Vec2[], width: number, depth: number, tread: number): Seg[] {
  const dirs = segmentDirs(center);
  return dirs.map((dir, i) => {
    const from = i > 0 ? landingHalf(dirs, i, width, depth) : 0;
    const to = i < dirs.length - 1 ? landingHalf(dirs, i + 1, width, depth) : 0;
    const avail = dist(center[i] as Vec2, center[i + 1] as Vec2) - from - to;
    const run = i === 0 || i === dirs.length - 1 || avail >= tread * 0.99;
    return { start: add(center[i] as Vec2, mul(dir, from)), dir, from, avail, run, treads: 0 };
  });
}

/** Rozdělí stupně do ramen (počet ramen ovlivní počet nášlapů: nášlapů = n − ramen). */
function fill(segs: Seg[], steps: StairSteps): { overflow: number; spare: number } {
  const runs = segs.filter((s) => s.run);
  let left = Math.max(0, steps.risers - runs.length);
  for (const s of runs) {
    s.treads = Math.min(left, Math.max(0, Math.floor(s.avail / steps.tread + 0.01)));
    left -= s.treads;
  }
  const last = runs[runs.length - 1];
  if (last) last.treads += left;
  const spare = last ? Math.max(0, last.avail - last.treads * steps.tread) : 0;
  return { overflow: left, spare };
}

/** Rozvržení schodiště z osy, výšky stupňů a spodní úrovně z0. */
export function stairLayout(
  center: readonly Vec2[],
  steps: StairSteps,
  width: number,
  landingDepth: number,
  z0: number,
): StairLayout {
  const segs = segments(center, width, landingDepth, steps.tread);
  const { overflow, spare } = fill(segs, steps);
  const runs: StairRun[] = [];
  const landings: StairLanding[] = [];
  const treads: StairTread[] = [];
  let z = z0;
  let number = 0;
  segs.forEach((s, i) => {
    if (i > 0) {
      // Podesta ve vrcholu: pravoúhlý lom = čtverec šířky ramene, rovný = hloubka landingDepth.
      const prev = segs[i - 1] as Seg;
      const at = add(center[i] as Vec2, mul(prev.dir, -s.from));
      landings.push({ outline: stairBand(at, prev.dir, 2 * s.from, width), z });
    }
    if (!s.run) {
      landings.push({ outline: stairBand(s.start, s.dir, Math.max(0, s.avail), width), z });
      return;
    }
    runs.push({
      index: runs.length,
      segment: i,
      start: s.start,
      dir: s.dir,
      treads: s.treads,
      risers: s.treads + 1,
      zStart: z,
    });
    for (let k = 1; k <= s.treads; k++) {
      number++;
      const a = add(s.start, mul(s.dir, (k - 1) * steps.tread));
      treads.push({
        run: runs.length - 1,
        number,
        outline: stairBand(a, s.dir, steps.tread, width),
        z: z + k * steps.riser,
      });
    }
    number++;
    z += (s.treads + 1) * steps.riser;
  });
  return { runs, landings, treads, overflow, spare };
}
