// Rozvržení ramen, podest a stupňů z osy (katalog-schodiste 13, 14): v lomu podesta (rovný lom = mezipodesta
// hloubky `landingDepth`, pravoúhlý = čtverec šířky ramene), nebo zabíhavé stupně (S4a – úseky spojené
// zabíhavými lomy jsou jedno rameno, winders.ts). Stupně se plní do ramen v pořadí podle délek (u zabíhavých
// délka výstupní čáry); úsek mezi dvěma podestami kratší než jeden stupeň je jen podesta (U se zrcadlem).
// Co se nevejde, prodlouží poslední rameno (výstraha `overflow`). Nic se neukládá (základ 4).
import type { ArcInfo } from './skeleton-arc.ts';
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { StairSteps } from './calc.ts';
import { flightUnits, stairBand, straightEdges, type Unit } from './layout-units.ts';
import type { StairCorner } from './types.ts';
import { flightShape, flightTreads, type WinderMethod } from './winders.ts';
import { chordStations } from './walk-edges.ts';

export interface StairRun {
  readonly index: number;
  /** Úsek osy (první úsek ramene). */
  readonly segment: number;
  /** Střed první podstupnice (nástup ramene) a směr výstupu prvního úseku. */
  readonly start: Vec2;
  readonly dir: Vec2;
  readonly treads: number;
  readonly risers: number;
  /** Úroveň nástupu a výstupu ramene (mm nad ±0). */
  readonly zStart: number;
  readonly zEnd: number;
  /** Šířka ramene mezi okraji a průměrná šířka b a výška h stupně ramene (mm). */
  readonly width: number;
  readonly going: number;
  readonly rise: number;
  /** Rameno se zabíhavými stupni (přes lom). */
  readonly winders: boolean;
  /** Přední hrany stupňů k = 0…treads (levý a pravý bod; hrana k je nášlap stupně k + 1, k = treads výstup). */
  readonly edges: readonly (readonly [Vec2, Vec2])[];
  /** Levý a pravý okraj ramene od první do poslední podstupnice. */
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  /** Výstupní čára ramene od první do poslední podstupnice. */
  readonly walk: readonly Vec2[];
  /** Nejmenší šířka zabíhavého stupně na vnitřním okraji (mm); null = jen rovné stupně. */
  readonly narrowest: number | null;
  /** Rameno po oblouku (točité, vřetenové – K4): střed, poloměry, úhel stupně; je i `winders`. */
  readonly arc?: ArcInfo;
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

export interface LayoutOptions {
  /** Co je v lomech (výchozí podesta). */
  readonly corners?: readonly StairCorner[];
  readonly method?: WinderMethod;
  /** Nejmenší šířka zabíhavého stupně, ke které se vyrovnání snaží dojít (mm). */
  readonly winderMin?: number;
}

export { stairBand };

/** Rozdělí stupně do ramen (počet ramen ovlivní počet nášlapů: nášlapů = n − ramen). */
function fill(units: Unit[], steps: StairSteps): { overflow: number; spare: number } {
  const runs = units.filter((s) => s.run);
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

type Built = Pick<StairRun, 'edges' | 'left' | 'right' | 'walk' | 'narrowest'> & {
  outlines: readonly (readonly Vec2[])[];
};

/** Rameno se zabíhavými stupni; poslední rameno se při přetečení prodlouží. */
function windersRun(u: Unit, b: number, width: number, opts: LayoutOptions): Built | string {
  const center = [...u.center];
  let sh = flightShape(center, width);
  if (typeof sh === 'string') return sh;
  // b po tětivě (E8): stupně sahají o kus dál než n · b po oblouku.
  const need = (chordStations(sh.walk, u.treads, b)[u.treads] as number) - sh.walk.length;
  if (need > 0.5) {
    const i = center.length - 1;
    center[i] = add(center[i] as Vec2, mul(u.lastDir, need));
    sh = flightShape(center, width);
    if (typeof sh === 'string') return sh;
  }
  const t = flightTreads(
    sh,
    u.treads,
    b,
    opts.method ?? 'proportional',
    Math.max(opts.winderMin ?? 130, b / 2),
  );
  if (typeof t === 'string') return t;
  return { ...t, left: sh.left, right: sh.right, outlines: t.outlines };
}

/** Rozvržení schodiště z osy, výšky stupňů a spodní úrovně z0; text = zabíhavé stupně nejdou postavit. */
export function stairLayout(
  center: readonly Vec2[],
  steps: StairSteps,
  width: number,
  landingDepth: number,
  z0: number,
  opts: LayoutOptions = {},
): StairLayout {
  const r = stairLayoutOrError(center, steps, width, landingDepth, z0, opts);
  if (typeof r === 'string') throw new Error(r);
  return r;
}

export function stairLayoutOrError(
  center: readonly Vec2[],
  steps: StairSteps,
  width: number,
  landingDepth: number,
  z0: number,
  opts: LayoutOptions = {},
): StairLayout | string {
  const units = flightUnits(center, opts.corners ?? [], width, landingDepth, steps.tread);
  if (typeof units === 'string') return units;
  const { overflow, spare } = fill(units, steps);
  const runs: StairRun[] = [];
  const landings: StairLanding[] = [];
  const treads: StairTread[] = [];
  let z = z0;
  let number = 0;
  for (const s of units) {
    for (const l of s.landingsBefore) landings.push({ outline: l, z });
    if (!s.run) {
      landings.push({ outline: stairBand(s.start, s.dir, Math.max(0, s.avail), width), z });
      continue;
    }
    const built = s.winders ? windersRun(s, steps.tread, width, opts) : straightEdges(s, steps.tread, width);
    if (typeof built === 'string') return built;
    runs.push({
      index: runs.length,
      segment: s.segment,
      start: s.start,
      dir: s.dir,
      treads: s.treads,
      risers: s.treads + 1,
      zStart: z,
      zEnd: z + (s.treads + 1) * steps.riser,
      width,
      going: steps.tread,
      rise: steps.riser,
      winders: s.winders,
      edges: built.edges,
      left: built.left,
      right: built.right,
      walk: built.walk,
      narrowest: built.narrowest,
    });
    built.outlines.forEach((outline, k) => {
      number++;
      treads.push({ run: runs.length - 1, number, outline, z: z + (k + 1) * steps.riser });
    });
    number++;
    z += (s.treads + 1) * steps.riser;
  }
  return { runs, landings, treads, overflow, spare };
}
