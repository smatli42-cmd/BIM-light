// Seznam pro okno, výkaz a dotaz: vždy všechny druhy; druh bez údaje je „nezjištěno“. A sloučení nového zjištění se starým.
import type { Model } from '../../model/types.ts';
import { LIMIT_DEFS, LIMITS_WARNING, UNKNOWN } from './kinds.ts';
import { askedPlace, samePlace } from './place.ts';
import { LIMIT_KINDS, type LimitRow, type LimitState, type SiteLimits } from './types.ts';

export interface LimitLine {
  readonly kind: LimitRow['kind'];
  readonly state: LimitState;
  readonly text: string;
  /** Chybí = nikdo to nezjišťoval. */
  readonly row?: LimitRow;
}

export const limitLines = (m: Model): readonly LimitLine[] =>
  LIMIT_KINDS.map((kind) => {
    const row = m.site?.limits?.rows.find((r) => r.kind === kind);
    return row ? { kind, state: row.state, text: row.text, row } : { kind, state: 'unknown', text: UNKNOWN };
  });

/**
 * Sloučí nové řádky do seznamu. Na stejném místě zůstane starý údaj se svým datem, když služba teď neodpověděla, a
 * ručně zapsaný údaj služba nepřepíše. Seznam jiného místa se zahodí celý, protože by tvrdil něco o cizím pozemku.
 */
export function mergedLimits(old: SiteLimits | undefined, next: SiteLimits): SiteLimits {
  const before = old && samePlace(old.place, next.place) ? old.rows : [];
  const rows = LIMIT_KINDS.flatMap((kind) => {
    const was = before.find((r) => r.kind === kind);
    const now = next.rows.find((r) => r.kind === kind);
    if (!now) return was ?? [];
    if (now.origin === 'other') return now.state === 'unknown' ? [] : now;
    return was && (was.origin === 'other' || now.state === 'unknown') && was.state !== 'unknown' ? was : now;
  });
  return { place: next.place, rows };
}

/** „24. 12. 2026“ */
export const dayText = (iso: string) => iso.split('-').reverse().map(Number).join('. ');

/** Dny zjištění od nejstaršího. */
export const limitDays = (l: SiteLimits | undefined): string[] => [...new Set((l?.rows ?? []).map((r) => r.checked))].sort(); // prettier-ignore

/** Seznam patří k jinému místu, než kde projekt teď stojí; jinak null. */
export function movedNote(m: Model): string | null {
  const l = m.site?.limits;
  const now = l && askedPlace(m);
  if (!l || (now && samePlace(l.place, now))) return null;
  return `Seznam platí pro jiné místo (${l.place.label}). Zjisti ho znovu.`;
}

/** Texty pod seznamem na výkrese i v okně výkazu: místo, upozornění a zdroje. Nejdou smazat. */
export function limitNotes(m: Model): string[] {
  const l = m.site?.limits;
  if (!l) return ['Ochrany a omezení zatím nikdo nezjišťoval.', LIMITS_WARNING];
  const days = limitDays(l).map(dayText);
  const when = days.length > 1 ? `${days[0]} až ${days.at(-1)}` : days[0];
  const credits = [...new Set(l.rows.flatMap((r) => (r.origin === 'service' && r.state !== 'unknown' ? [LIMIT_DEFS[r.kind].source.credit] : [])))]; // prettier-ignore
  return [
    [`Místo: ${l.place.label}`, ...(when ? [`zjištěno ${when}`] : [])].join(', '),
    ...[movedNote(m)].filter((x) => x !== null),
    LIMITS_WARNING,
    ...(credits.length ? [`Zdroje: ${credits.join('; ')}.`] : []),
  ];
}
