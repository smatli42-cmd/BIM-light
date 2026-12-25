// Kontroly odskoků a prostupů pasu (návrh základů 3.12): prostup v základové spáře, u rohu nebo u odskoku, prostup
// mimo pas a odskok vyšší než betonová část, ve kterém beton nenavazuje. Jen upozorňují, posoudí statik.
import type { CheckIssue } from '../check/walls.ts';
import { pointAtStation, lengthAt } from '../opening/along.ts';
import { endPoint, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { FootingSolved, SolvedOpening } from './foundation.ts';
import { mainConcrete } from './quantities.ts';
import type { FoundationRules } from './types.ts';

/**
 * Kde na pasu začíná roh (mm od začátku): v rohu je to vnitřní líc souseda, na volném konci a v T hrana pasu.
 */
function corner(s: FootingSolved, end: PathEnd): number {
  const { start = 0, length = 0 } = s.extent ?? {};
  const edge = end === 'start' ? 0 : length;
  const axis = lengthAt(s.base, endPoint(s.axis, end)) - start;
  const inside = end === 'start' ? axis > edge : axis < edge;
  return inside && s.ends[end] === 'joined' ? 2 * axis - edge : edge;
}

/** Proč je prostup na špatném místě; null = v pořádku. */
function badPlace(s: FootingSolved, o: SolvedOpening, limit: number): string | null {
  const { at, width } = o.opening;
  const [a, b] = [at - width / 2, at + width / 2];
  const length = s.extent?.length ?? 0;
  if (o.volume <= 0 || a < -0.5 || b > length + 0.5) return 'leží mimo pas.';
  const under = s.segments.filter((x) => x.from < b && x.to > a);
  const over = Math.round(o.z0 - Math.max(...under.map((x) => x.bottom)));
  if (over < limit)
    return over <= 0
      ? 'je v základové spáře.'
      : `je jen ${over} mm nad základovou spárou, zadáno je nejméně ${limit}.`;
  const near = Math.round(Math.min(a - corner(s, 'start'), corner(s, 'end') - b));
  if (near < limit)
    return near <= 0 ? 'je v rohu pasů.' : `je jen ${near} mm od rohu, zadáno je nejméně ${limit}.`;
  const step = s.segments.slice(1).some((x) => x.from > a - limit && x.from < b + limit);
  return step ? `je u odskoku spáry, zadáno je nejméně ${limit} mm.` : null;
}

const place = (s: FootingSolved, at: number): Vec2 => pointAtStation(s.base, at + (s.extent?.start ?? 0), 0);

export function badOpenings(s: FootingSolved, name: string, r: FoundationRules): CheckIssue[] {
  return s.openings.flatMap((o): CheckIssue[] => {
    const why = badPlace(s, o, r.opening);
    return why
      ? [
          {
            kind: 'footingOpening',
            wallIds: [s.footing.id],
            at: place(s, o.opening.at),
            message: `${name}: prostup ${o.opening.mark} ${why} Posoudí statik.`,
          },
        ]
      : [];
  });
}

/** Odskok, který po zkrácení nebo rozdělení stěny leží mimo pas a spáru nemění. */
export function lostSteps(s: FootingSolved, name: string): CheckIssue[] {
  const lost = (s.footing.steps ?? []).filter((x) => !s.segments.slice(1).some((g) => g.from === x.at));
  return lost.map((x) => ({
    kind: 'footingStep',
    wallIds: [s.footing.id],
    at: place(s, Math.min(x.at, s.extent?.length ?? 0)),
    message: `${name}: odskok ${Math.round(x.drop)} ve vzdálenosti ${Math.round(x.at)} leží mimo pas a spáru nemění. Posuň ho, nebo ho odeber.`,
  }));
}

export function highSteps(s: FootingSolved, name: string): CheckIssue[] {
  const main = mainConcrete(s);
  return s.segments.slice(1).flatMap((x, i): CheckIssue[] => {
    const before = s.segments[i];
    const upper = before && before.bottom > x.bottom ? before : x;
    const level = upper.parts.find((p) => p.part === main);
    const drop = Math.round(Math.abs((before?.bottom ?? 0) - x.bottom));
    const height = Math.round(level ? level.z1 - level.z0 : 0);
    if (!level || drop <= height) return [];
    return [
      {
        kind: 'footingStep',
        wallIds: [s.footing.id],
        at: place(s, x.from),
        message: `${name}: odskok ${drop} je vyšší než beton pasu ${height}, beton v něm nenavazuje. Rozděl ho na nižší.`,
      },
    ];
  });
}
