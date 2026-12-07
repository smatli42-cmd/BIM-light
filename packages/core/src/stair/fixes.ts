// Návrhy oprav k nálezům kontroly (navrh-schodiste-2 část 2.4 bod 2, část 3 `stair.check`): každý návrh je
// hotové volání příkazu registru `{command, args, effect}` – AI i info box z nich jen vybírají, nic
// nevymýšlejí. Stopa je pevná: oprava je vždy výslovný krok uživatele (zkrátit rameno, stupeň méně, zrušit
// špendlík), nikdy tichý posun.
import type { Id } from '../ids/index.ts';
import type { StairSkeleton, SkeletonFlight } from './skeleton-types.ts';
import type { StairRules } from './types.ts';

export interface StairFix {
  readonly command: string;
  readonly args: Readonly<Record<string, unknown>>;
  /** Účinek slovy: „rameno 2 zkrátit o 35 mm (9 × 280)“. */
  readonly effect: string;
}

const mm = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

/** Ideální šířka stupně pro výšku h: krok − 2h dolů na mm, nejméně mez sady pravidel. */
export const idealGoing = (rise: number, r: StairRules): number =>
  Math.max(r.treadMin, Math.floor(r.stepTarget - 2 * rise + 1e-9));

/** Délka zóny ramene tak, aby b vyšlo ideálně; první rameno se mění u nástupu, ostatní u svého konce. */
function resize(stairId: Id, f: SkeletonFlight, r: StairRules): StairFix | null {
  if (f.winders || f.treads < 1) return null;
  const b = idealGoing(f.rise, r);
  const by = f.treads * b - f.length;
  if (Math.abs(by) < 0.5) return null;
  // b ořezané mezí treadMin a krok 2h + b pořád nad mezí: délka ramene nález nevyřeší, když b už mez splňuje
  // (pomůže „o výšku více“; fronta K1a-3).
  if (2 * f.rise + b > r.stepMax + 0.5 && f.going >= r.treadMin - 0.5) return null;
  return {
    command: 'stair.setFootprint',
    args: { stairId, zone: f.zone + 1, length: f.treads * b, keep: f.index === 0 ? 'end' : 'start' },
    effect: `rameno ${f.index + 1} ${by < 0 ? 'zkrátit' : 'prodloužit'} o ${mm(Math.abs(by))} mm (${f.treads} × ${b})`,
  };
}

/** Opravy šířky stupně a kroku 2h + b: délky ramen, o výšku méně / více, zrušení špendlíků počtu. */
export function goingFixes(stairId: Id, sk: StairSkeleton, r: StairRules, auto: boolean): StairFix[] {
  const out = sk.flights.flatMap((f) => resize(stairId, f, r) ?? []);
  const steps = sk.flights.filter((f) => f.treads > 0).map((f) => 2 * f.rise + f.going);
  const n = sk.risers;
  const count = (k: number, why: string): StairFix => ({
    command: 'stair.setDivision',
    args: { stairId, risers: k },
    effect: `${why}: ${k} výšek po ${mm(sk.height / k)} mm`,
  });
  // Jiný počet výšek jde rozdělit jen tehdy, když aspoň jedno rameno nemá špendlík počtu.
  const free = sk.flights.some((f) => !f.pinned);
  if (free && steps.some((x) => x < r.stepMin) && n > sk.flights.length)
    out.push(count(n - 1, 'o výšku méně'));
  if (free && steps.some((x) => x > r.stepMax)) out.push(count(n + 1, 'o výšku více'));
  if (!auto)
    out.push({
      command: 'stair.setDivision',
      args: { stairId, risers: 'auto' },
      effect: 'počet výšek dopočítat podle typu',
    });
  for (const f of sk.flights)
    if (f.pinned)
      out.push({
        command: 'stair.setDivision',
        args: { stairId, flightRisers: [{ flight: f.index + 1, risers: null }] },
        effect: `zrušit špendlík počtu výšek ramene ${f.index + 1}`,
      });
  return out;
}

/** Opravy nestejné výšky stupňů: připíchnutou podestu dát na násobek h, nebo špendlík zrušit. */
export function riseFixes(stairId: Id, sk: StairSkeleton): StairFix[] {
  const out: StairFix[] = [];
  sk.flights.slice(0, -1).forEach((f, i) => {
    const l = sk.landings.find((x) => x.pinned && Math.abs(x.z - f.zEnd) < 0.01);
    if (!l) return;
    const done = f.firstStep - 1 + f.risers;
    const level = Math.round(done * sk.rise * 10) / 10;
    if (Math.abs(level - l.level) > 0.05)
      out.push({
        command: 'stair.setDivision',
        args: { stairId, landingLevels: [{ landing: i + 1, level }] },
        effect: `podestu ${i + 1} dát na ${mm(level)} mm nad nástupem (${done} výšek po ${mm(sk.rise)})`,
      });
    out.push({
      command: 'stair.setDivision',
      args: { stairId, landingLevels: [{ landing: i + 1, level: null }] },
      effect: `zrušit špendlík výšky podesty ${i + 1}`,
    });
  });
  return out;
}

/** Opravy stupňů přečnívajících zónu (pevné b): zónu prodloužit, nebo b přizpůsobit zóně. */
export function overFixes(stairId: Id, f: SkeletonFlight): StairFix[] {
  // Délku jde zadat jen přímému rameni (zabíhavé má okraje s lomy – upraví se po bodech).
  const longer: StairFix[] = f.winders
    ? []
    : [
        {
          command: 'stair.setFootprint',
          args: { stairId, zone: f.zone + 1, length: Math.round((f.length + f.over) * 10) / 10 },
          effect: `zónu ramene ${f.index + 1} prodloužit o ${mm(f.over)} mm`,
        },
      ];
  return [
    ...longer,
    {
      command: 'stair.setDivision',
      args: { stairId, going: 'fit' },
      effect: 'šířku stupně přizpůsobit zónám (b = délka zóny / počet stupnic)',
    },
  ];
}
