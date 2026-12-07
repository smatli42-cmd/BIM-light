// Kostra schodiště (navrh-schodiste-2 část 2.2): stupně a podesty spočítané ze stopy a pravidel dělení –
// každý stupeň má číslo, přední hranu, obrys, výšku a šířku b na výstupní čáře; výstupní čára po zónách.
// Čistá geometrie povrchů, po kterých se chodí; na konstrukci nezávisí. Nic se neukládá (základ 4) a nic se
// samo neposouvá: stopa je pevná, co nevyjde, ohlásí kontrola (checks.ts) s návrhem opravy.
import type { Vec2 } from '../geometry/index.ts';
import { divideStair, type DivisionNote } from './division.ts';
import { flightZones, footprintError, type StairWalkline, type StairZone } from './footprint.ts';
import { buildFlight, flightFrame, type BuiltFlight, type FlightFrame } from './skeleton-flight.ts';
import { landingsOf } from './skeleton-landing.ts';
import { followStep } from './step-outline.ts';
import type {
  SkeletonFlight,
  SkeletonInput,
  SkeletonLanding,
  SkeletonStep,
  StairSkeleton,
} from './skeleton-types.ts';

export * from './skeleton-types.ts';

const same = (a: readonly number[]) => a.every((x) => Math.abs(x - (a[0] as number)) < 0.01);

/** Špendlíky výšek podest: kolik ramen leží pod podestou (první připíchnutá zóna ve skupině podest). */
function landingPins(zones: readonly StairZone[]) {
  const pins: { after: number; level: number }[] = [];
  let after = 0;
  let taken = false;
  for (const z of zones) {
    if (z.kind === 'flight') {
      after++;
      taken = false;
    } else if (z.level !== null && !taken) {
      pins.push({ after, level: z.level });
      taken = true;
    }
  }
  return pins;
}

/** Rámy ramen (délka výstupní čáry je známá dřív než počet stupňů), nebo text chyby. */
function framesOf(zones: readonly StairZone[], walkline: StairWalkline): FlightFrame[] | string {
  const frames: FlightFrame[] = [];
  for (const f of flightZones(zones)) {
    const fr = flightFrame(f.z, walkline);
    if (typeof fr === 'string') return `Zóna ${f.zone + 1}: ${fr}`;
    frames.push(fr);
  }
  return frames;
}

function divisionOf(inp: SkeletonInput, frames: readonly FlightFrame[]) {
  const stepLevels = Object.fromEntries(
    Object.entries(inp.steps).flatMap(([k, v]) => (v.level === null ? [] : [[k, v.level]])),
  );
  return divideStair({
    height: inp.height,
    riserMax: inp.riserMax,
    division: inp.division,
    flights: frames.map((f) => ({ length: f.length, pin: f.zone.risers })),
    landingPins: landingPins(inp.zones),
    stepLevels,
  });
}

/** Připíchnuté hrany ramene podle místního pořadí hrany (výjimky stupňů `riserLine`). */
function edgePins(inp: SkeletonInput, first: number, treads: number) {
  const pins = new Map<number, readonly [Vec2, Vec2]>();
  for (let k = 0; k <= treads; k++) {
    const line = inp.steps[String(first + k)]?.riserLine;
    if (line) pins.set(k, line);
  }
  return pins;
}

/** Kostra schodiště, nebo text chyby (stopa nejde postavit). */
export function stairSkeleton(inp: SkeletonInput): StairSkeleton | string {
  const bad = footprintError(inp.zones);
  if (bad) return bad;
  const fz = flightZones(inp.zones);
  const frames = framesOf(inp.zones, inp.division.walkline);
  if (typeof frames === 'string') return frames;
  const div = divisionOf(inp, frames);
  const notes = [...div.notes];
  const flights: SkeletonFlight[] = [];
  const steps: SkeletonStep[] = [];
  const rests: SkeletonLanding[] = [];
  let first = 1;
  for (let i = 0; i < frames.length; i++) {
    const fr = frames[i] as FlightFrame;
    const [risers, treads] = [div.perFlight[i] as number, div.treads[i] as number];
    const built = buildFlight(fr, {
      treads,
      going: inp.division.going,
      walkline: inp.division.walkline,
      pins: edgePins(inp, first, treads),
      method: inp.winderMethod,
      winderMin: inp.winderMin,
    });
    if (typeof built === 'string') return built;
    for (const k of built.ignoredPins)
      notes.push({ kind: 'stepLevel', text: `připíchnutá hrana stupně ${first + k} nejde dodržet` });
    const zone = (fz[i] as { zone: number }).zone;
    const lv = (j: number) => div.levels[first - 1 + j] as number;
    const rises = Array.from({ length: risers }, (_, j) => lv(j + 1) - lv(j));
    const z = (j: number) => inp.bottom + lv(j);
    flights.push(flightOf(i, zone, fr, built, first, risers, treads, z(0), z(risers), rises));
    for (let j = 1; j <= risers; j++)
      steps.push(stepOf(first + j - 1, i, zone, built, j, rises[j - 1] as number, z(j)));
    if (built.rest)
      rests.push({ zone: -1, outline: built.rest, z: z(risers), level: lv(risers), pinned: false });
    first += risers;
  }
  const landings = landingsOf(inp, flights, div.levels);
  if (typeof landings === 'string') return landings;
  return {
    ...skeletonOf(inp, flights, landings, rests, div.risers),
    steps: steps.map((x) => customStep(x, inp, notes)),
    notes,
  };
}

/** Vlastní obrys stupně (výjimka, K3): se zámkem tam, kde je nakreslený, jinak jde s přední hranou stupně. */
function customStep(x: SkeletonStep, inp: SkeletonInput, notes: DivisionNote[]): SkeletonStep {
  const o = inp.steps[String(x.number)];
  if (!o?.outline) return x;
  if (!x.outline) {
    notes.push({
      kind: 'stepLevel',
      text: `stupeň ${x.number} nemá stupnici (nášlap je podesta) – obrys nejde použít`,
    });
    return x;
  }
  const outline = o.locked === false && o.anchor ? followStep(o.outline, o.anchor, x.front) : o.outline;
  return { ...x, outline, custom: true };
}

function skeletonOf(
  inp: SkeletonInput,
  flights: SkeletonFlight[],
  landings: SkeletonLanding[],
  rests: SkeletonLanding[],
  risers: number,
) {
  return {
    height: inp.height,
    bottom: inp.bottom,
    risers,
    rise: inp.height / risers,
    flights,
    landings: [...landings, ...rests].sort((a, b) => a.z - b.z),
  };
}

/** Stupeň j ramene: přední hrana = hrana j − 1; poslední výška ramene nemá stupnici (E9). */
function stepOf(
  number: number,
  flight: number,
  zone: number,
  b: BuiltFlight,
  j: number,
  rise: number,
  z: number,
): SkeletonStep {
  return {
    number,
    flight,
    zone,
    front: b.edges[j - 1] as readonly [Vec2, Vec2],
    outline: b.outlines[j - 1] ?? null,
    rise,
    z,
    going: b.goings[j - 1] ?? null,
  };
}

function flightOf(
  index: number,
  zone: number,
  fr: FlightFrame,
  b: BuiltFlight,
  firstStep: number,
  risers: number,
  treads: number,
  zStart: number,
  zEnd: number,
  rises: readonly number[],
): SkeletonFlight {
  const used = b.goings.reduce((s, x) => s + x, 0);
  return {
    index,
    zone,
    risers,
    treads,
    firstStep,
    zStart,
    zEnd,
    start: fr.start,
    dir: fr.dir,
    width: fr.width,
    rise: (zEnd - zStart) / risers,
    going: treads > 0 ? used / treads : 0,
    uniform: same(rises) && (!b.goings.length || same(b.goings)),
    length: fr.length,
    over: b.over,
    winders: !fr.straight,
    narrowest: b.narrowest,
    edges: b.edges,
    left: b.left,
    right: b.right,
    walk: b.walk,
    pinned: fr.zone.risers !== null,
    ...(b.arc ? { arc: b.arc } : {}),
  };
}
