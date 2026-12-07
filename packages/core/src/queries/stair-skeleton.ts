// Dotazy nového pojetí schodišť (navrh-schodiste-2 část 3, etapa K1a): `stair.get` = záměr (stopa, dělení,
// špendlíky, výjimky) a kostra (ramena s počty výšek, stupně s číslem, výškou a b); `stair.check` = jen nálezy
// kontroly s opravami jako hotovými voláními příkazů. AI vidí totéž co info box (základ 15).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { stepsLabel } from '../stair/calc.ts';
import { stairFindings } from '../stair/checks.ts';
import { allStairs, stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import type { SkeletonFlight } from '../stair/skeleton-types.ts';
import type { Stair } from '../stair/types.ts';
import { stairTurns } from '../stair/footprint-turn.ts';
import { stairBelow, stairNumberOffset } from '../stair/numbering.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: { x: number; y: number }) => ({ x: r1(p.x), y: r1(p.y) });

const flightInfo = (f: SkeletonFlight) => ({
  flight: f.index + 1,
  zone: f.zone + 1,
  risers: f.risers,
  treads: f.treads,
  riser: r1(f.rise),
  going: r1(f.going),
  step: r1(2 * f.rise + f.going),
  uniform: f.uniform,
  firstStep: f.firstStep,
  lastStep: f.firstStep + f.risers - 1,
  zStart: r1(f.zStart),
  zEnd: r1(f.zEnd),
  width: r1(f.width),
  length: r1(f.length),
  pinned: f.pinned,
  winders: f.winders,
  narrowest: f.narrowest === null ? null : r1(f.narrowest),
  // Po oblouku (K4) jen začátek, střed a konec – celá kružnice je v `arc`.
  walkline: f.arc
    ? [0, f.walk.length >> 1, f.walk.length - 1].flatMap((i) => (f.walk[i] ? [pt(f.walk[i])] : []))
    : f.walk.map(pt),
  ...(f.arc && {
    arc: {
      center: pt(f.arc.center),
      sweep: f.arc.sweep,
      inner: r1(f.arc.inner),
      outer: r1(f.arc.outer),
      walkRadius: r1(f.arc.walk),
      stepAngle: Math.round(f.arc.step * 100) / 100,
    },
  }),
});

/** Kostra pro výpis: ramena, podesty a (na požádání) stupně. */
export function skeletonInfo(g: StairGeometry, withSteps: boolean) {
  const sk = g.skeleton;
  return {
    H: r1(sk.height),
    risers: sk.risers,
    riser: r1(sk.rise),
    label: stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread),
    /** Počty výšek po ramenech; součet = risers (doplněk E9). */
    perFlight: sk.flights.map((f) => f.risers),
    flights: sk.flights.map(flightInfo),
    landings: sk.landings
      .filter((l) => l.zone >= 0)
      .map((l) => ({
        zone: l.zone + 1,
        level: r1(l.level),
        z: r1(l.z),
        pinned: l.pinned,
        outline: l.outline.map(pt),
      })),
    ...(withSteps
      ? {
          steps: sk.steps.map((x) => ({
            number: x.number,
            flight: x.flight + 1,
            riser: r1(x.rise),
            going: x.going === null ? null : r1(x.going),
            level: r1(x.z - sk.bottom),
            z: r1(x.z),
            front: x.front.map(pt),
            /** null = nášlap je podesta nebo podlaha (poslední výška ramene). */
            outline: x.outline?.map(pt) ?? null,
          })),
        }
      : {}),
  };
}

const intent = (s: Stair) => ({
  id: s.id,
  storeyId: s.storeyId,
  typeId: s.typeId,
  height: s.height,
  footprintFrom: s.footprintFrom,
  zones: s.footprint.map((z, i) => ({ zone: i + 1, ...z })),
  turns: stairTurns(s.footprint).map((t) => ({
    turn: t.turn,
    kind: t.kind,
    zones: t.zones.map((z) => z + 1),
  })),
  division: s.division,
  stepOverrides: s.steps,
});

export const stairGet = defineQuery<{ stairId: string; detail?: 'overview' | 'steps' }, unknown>({
  name: 'stair.get',
  label: 'Schodiště – záměr a kostra',
  description:
    'Jedno schodiště stairId: záměr = stopa zones (pořadí zone od 1; rameno left / right a špendlík risers, ' +
    'podesta outline a špendlík level), lomy turns (turn od 1, kind landing / winders, zones – přepíná ' +
    'stair.setFootprint {turn, as}), pravidla dělení division, výjimky stupňů stepOverrides, footprintFrom ' +
    '(line = stopa z čáry, zones = zadaná po zónách); kostra = H, risers n, riser h, perFlight = počty výšek ' +
    'po ramenech (součet = n), flights (rameno: risers, treads = stupnic, riser h, going b na výstupní čáře, ' +
    'step 2h + b, čísla první a poslední výšky, úrovně, šířka, délka zóny, walkline), landings (level nad ' +
    'nástupem, z nad ±0). detail "steps" přidá steps: každý stupeň s číslem, výškou riser, šířkou going, ' +
    'úrovní nášlapu, přední hranou front a obrysem. below = schodiště, na které navazuje zespodu (konec ve ' +
    'výšce nástupu, překryv půdorysů), firstNumber = číslo prvního stupně při průběžném číslování přes podlaží ' +
    '(styl numbering building). findings = počet nálezů kontroly (stair.check).',
  group: 'Schodiště',
  examples: [{ stairId: 'STAIR_ID' }, { stairId: 'STAIR_ID', detail: 'steps' }],
  params: S.object(
    { stairId: S.id, detail: S.enumOf(['overview', 'steps'], 'podrobnost (výchozí overview)') },
    ['stairId'],
  ),
  run(m: Model, p) {
    const s = m.stairs?.[p.stairId];
    if (!s) return { error: `Schodiště ${p.stairId} neexistuje` };
    const g = stairGeometry(m, s);
    if (typeof g === 'string') return { ...intent(s), error: g };
    return {
      ...intent(s),
      ...skeletonInfo(g, p.detail === 'steps'),
      below: stairBelow(m, s, g)?.s.id ?? null,
      firstNumber: stairNumberOffset(m, s, g) + 1,
      findings: stairFindings(m, s, g).length,
    };
  },
});

export const stairCheck = defineQuery<{ stairId?: string }, unknown>({
  name: 'stair.check',
  label: 'Schodiště – nálezy kontroly',
  description:
    'Jen nálezy kontroly schodiště stairId (bez něj všech schodišť projektu – seznam schodišť s nálezy, např. ' +
    'po změně výšky podlaží): key, text „naměřeno (mez)“, source a fixes = návrhy opravy jako hotová volání ' +
    '{command, args, effect} – stačí jedno vybrat a zavolat. Kontrola nikdy nebrání příkazu; sada pravidel ' +
    '„Stávající schodiště“ nehlásí nic. ok = bez nálezů; error = schodiště nejde spočítat.',
  group: 'Schodiště',
  examples: [{ stairId: 'STAIR_ID' }, {}],
  params: S.object({ stairId: S.id }, []),
  run: (m: Model, p) =>
    allStairs(m)
      .filter((s) => !p.stairId || s.id === p.stairId)
      .map((s) => {
        const g = stairGeometry(m, s);
        if (typeof g === 'string') return { stairId: s.id, ok: false, error: g, findings: [] };
        const findings = stairFindings(m, s, g);
        return { stairId: s.id, ok: findings.length === 0, findings };
      }),
});
