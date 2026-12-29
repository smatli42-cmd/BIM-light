// Kontrola zařízení v podhledu (návrh podhledů kap. 4, „Svítidlo v kaslíku nebo na hraně“): jen upozorní.
import { profiledRuns } from '../ceiling/edge-bodies.ts';
import { insidePolys, toSegment } from '../ceiling/segments.ts';
import { solvedCeiling, type CeilingSolved } from '../ceiling/solve.ts';
import type { Model } from '../model/types.ts';
import { tileTaken } from './tile-spot.ts';
import { fixtureOutline, fixturePlace, fixtures, type Fixture, type FixturePlace } from './place.ts';

type Fault = 'cove' | 'edge' | 'taken';

function faultOf(m: Model, s: CeilingSolved, x: Fixture, place: FixturePlace): Fault | null {
  if (place.on === 'cove') return 'cove';
  // Uzavřený kaslík: deska pod ním je, ale nad ní vede krček a pásek.
  const inNeck = profiledRuns(m, s).some(
    ({ run, profile }) =>
      run.levelId === place.levelId &&
      profile.neck !== null &&
      profile.neck < 0 &&
      run.edges.some((e) => toSegment(x.at, [e.a, e.b]) < -(profile.neck ?? 0)),
  );
  if (inNeck) return 'cove';
  const level = [...s.regions, ...s.slopes]
    .filter((r) => r.levelId === place.levelId)
    .flatMap((r) => r.polygons);
  if (!fixtureOutline(x, 1).every((p) => insidePolys(p, level))) return 'edge';
  return tileTaken(m, x.el, x.at, new Set([x.el.id])) ? 'taken' : null;
}

const TEXT: Readonly<Record<Fault, string>> = {
  cove: 'leží v kaslíku, ne v podhledu. Posuňte zařízení do plochy.',
  edge: 'leží přes hranu úrovně nebo přes stěnu. Posuňte zařízení dál.',
  taken: 'leží v kazetě přes jiné zařízení. Posuňte jedno do vedlejší kazety.',
};

/** Hlášky u podhledu, stejná vada u víc kusů jednoho typu je jedna. */
export function fixtureTexts(m: Model, s: CeilingSolved): string[] {
  const found = new Map<string, number>();
  for (const x of fixtures(m)) {
    if (x.el.variant.kind !== 'main') continue;
    const place = fixturePlace(m, x);
    const fault = place.ceilingId === s.ceiling.id ? faultOf(m, s, x, place) : null;
    if (!fault) continue;
    const key = `${x.type.name}|${fault}`;
    found.set(key, (found.get(key) ?? 0) + 1);
  }
  return [...found].map(([key, n]) => {
    const [name = '', fault] = key.split('|') as [string, Fault];
    return `${name}${n > 1 ? ` (${n}×)` : ''} ${TEXT[fault]}`;
  });
}

/** Hláška u jednoho kusu (stránka kusu v panelu); null = leží správně. */
export function fixtureProblem(m: Model, x: Fixture): string | null {
  const place = fixturePlace(m, x);
  const s = place.ceilingId && solvedCeiling(m, place.ceilingId);
  const fault = s ? faultOf(m, s, x, place) : null;
  return fault && `${x.type.name} ${TEXT[fault]}`;
}
