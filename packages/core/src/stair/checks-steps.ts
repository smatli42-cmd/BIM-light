// Kontroly stupňů z kostry (navrh-schodiste-2 část 5.2, ČSN 73 4130): 2h + b, výška a šířka stupně, sklon,
// počet výšek v rameni a šířka ramene – po ramenech, protože ramena se po úpravě stopy nebo špendlíkem můžou
// lišit. Nestejné b nebo h, přesah zóny a nedodržené špendlíky jsou nálezy s návrhem opravy (fixes.ts).
import type { StairGeometry } from './geometry.ts';
import { goingFixes, overFixes, riseFixes, type StairFix } from './fixes.ts';
import type { StairSkeleton } from './skeleton-types.ts';
import type { Stair, StairRules } from './types.ts';

export type StairCheckKey =
  | 'step'
  | 'riser'
  | 'tread'
  | 'going'
  | 'rise'
  | 'slope'
  | 'risersPerRun'
  | 'width'
  | 'zone'
  | 'pins'
  | 'landing'
  | 'headroom'
  | 'fit'
  | 'railing'
  | 'wall'
  | 'support'
  | 'winders'
  | 'clash'
  | 'door'
  | 'floors'
  | 'spindle';

export interface StairCheck {
  readonly key: StairCheckKey;
  readonly ok: boolean;
  /** Text jako v Arditu: „2h + b = 630 mm (600–650, ideál 630)“. */
  readonly text: string;
  /** Zdroj meze (norma, sada pravidel). */
  readonly source: string;
  /** Návrhy opravy jako hotová volání příkazů (jen u nálezu). */
  readonly fixes?: readonly StairFix[];
  /** Prvky, kterých se nález týká (stěna, otvor – kontrola kolizí K3). */
  readonly elementIds?: readonly string[];
}

export const mm = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

const differ = (a: readonly number[], tol: number) => Math.max(...a) - Math.min(...a) > tol;
const list = (a: readonly number[]) => (differ(a, 0.05) ? a.map(mm).join(' / ') : mm(a[0] ?? 0));

export function stepChecks(g: StairGeometry, s: Stair, r: StairRules, src: string): StairCheck[] {
  const sk = g.skeleton;
  const fl = sk.flights.filter((f) => f.treads > 0);
  const steps = fl.map((f) => 2 * f.rise + f.going);
  const goings = fl.map((f) => f.going);
  const rises = sk.steps.map((x) => x.rise);
  const slopes = fl.map((f) => (Math.atan2(f.rise, f.going) * 180) / Math.PI);
  const runs = sk.flights.map((f) => f.risers);
  const widths = sk.flights.map((f) => f.width);
  const stepOk = steps.every((x) => x >= r.stepMin - 0.5 && x <= r.stepMax + 0.5);
  const fix = () => goingFixes(s.id, sk, r, s.division.risers === 'auto');
  const out: StairCheck[] = [
    {
      key: 'step',
      ok: stepOk,
      text: `2h + b = ${list(steps)} mm (${r.stepMin}–${r.stepMax}, ideál ${r.stepTarget})`,
      source: src,
      ...(stepOk ? {} : { fixes: fix() }),
    },
    {
      key: 'riser',
      ok: Math.max(...rises) <= r.riserMax + 1e-6,
      text: `výška stupně ${list(sk.flights.map((f) => f.rise))} mm (nejvýš ${r.riserMax})`,
      source: src,
    },
    {
      key: 'tread',
      ok: !goings.length || Math.min(...goings) >= r.treadMin - 1e-6,
      text: `šířka stupně ${list(goings)} mm (nejméně ${r.treadMin})`,
      source: src,
    },
    {
      key: 'slope',
      ok: !slopes.length || Math.max(...slopes) <= r.slopeMax + 1e-6,
      text: `sklon ${list(slopes)}° (nejvýš ${r.slopeMax}°)`,
      source: src,
    },
    {
      key: 'risersPerRun',
      ok: Math.min(...runs) >= r.risersMin && Math.max(...runs) <= r.risersMax,
      text: `stupňů v rameni ${runs.join(' + ')} (${r.risersMin}–${r.risersMax})`,
      source: src,
    },
    {
      key: 'width',
      ok: Math.min(...widths) >= r.widthMin - 1e-6,
      text: `šířka ramene ${list(widths)} mm (nejméně ${r.widthMin})`,
      source: src,
    },
  ];
  return [...out, ...intentChecks(s, sk, goings, rises, src, fix)];
}

/** Co nevyšlo ze záměru: nestejná ramena, nestejné výšky, stupně přes konec zóny, nedodržené špendlíky. */
function intentChecks(
  s: Stair,
  sk: StairSkeleton,
  goings: readonly number[],
  rises: readonly number[],
  src: string,
  fix: () => StairFix[],
): StairCheck[] {
  const out: StairCheck[] = [];
  if (goings.length > 1 && differ(goings, 0.5))
    out.push({
      key: 'going',
      ok: false,
      text: `šířka stupně se v ramenech liší: ${goings.map(mm).join(' / ')} mm (má být stejná)`,
      source: `${src}; stejná šířka stupňů ve všech ramenech`,
      fixes: fix(),
    });
  if (differ(rises, 0.05))
    out.push({
      key: 'rise',
      ok: false,
      text: `výška stupňů se liší: ${mm(Math.min(...rises))}–${mm(Math.max(...rises))} mm (má být stejná)`,
      source: `${src}; stejná výška všech stupňů schodiště`,
      fixes: riseFixes(s.id, sk),
    });
  for (const f of sk.flights)
    if (f.over > 0.5)
      out.push({
        key: 'zone',
        ok: false,
        text: `rameno ${f.index + 1} je o ${mm(f.over)} mm delší než zóna (pevná šířka stupně)`,
        source: 'BIM-light – stopa je pevná',
        fixes: overFixes(s.id, f),
      });
  for (const n of sk.notes)
    out.push({ key: 'pins', ok: false, text: n.text, source: 'BIM-light – špendlíky dělení' });
  return out;
}
