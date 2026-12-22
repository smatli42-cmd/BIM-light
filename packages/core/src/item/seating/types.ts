// Osazení předmětu do nábytku (rozhodnutí uživatele 2026-12-22, docs/navrh-jednotny-predmet.md kap. 11): předmět,
// který jde zapustit do pracovní desky nebo dílce skříně, má u typu volbu, jak v desce sedí. Povolené volby a
// výchozí hodnoty dává šablona, otvor se počítá z těles (opening.ts) – jeden mechanismus pro všechny předměty.
import type { ItemParams } from '../types.ts';

/** Na desku (stojí celé nahoře), zapuštěné (kus nad lícem, zbytek v otvoru), pod desku (okraj pod deskou). */
export const SEATING_KINDS = ['top', 'recessed', 'under'] as const;
export type SeatingKind = (typeof SEATING_KINDS)[number];

export const SEATING_NAMES: Readonly<Record<SeatingKind, string>> = {
  top: 'Na desku',
  recessed: 'Zapuštěné',
  under: 'Pod desku',
};

const SUFFIX = / – (na desku|zapuštěné|pod desku)$/;

/** Nese název typu osazení („Umyvadlová mísa – pod desku“)? */
export const namesSeating = (name: string) => SUFFIX.test(name);

/** Název bez osazení. */
export const plainName = (name: string) => name.replace(SUFFIX, '');

/** Osazení typu předmětu; chybějící hodnoty = výchozí šablony. */
export interface Seating {
  readonly kind: SeatingKind;
  /** Zapuštěné: kolik mm okraje zůstane nad lícem desky (0 = do roviny). */
  readonly above?: number;
}

/** Osazení, které šablona dovoluje. Míry smí záviset na mírách kusu. */
export interface SeatingSpec {
  /** Povolené volby, první je výchozí; jediná volba = v rozhraní se nevybírá. */
  readonly kinds: readonly SeatingKind[];
  /** Zapuštěné: výchozí a největší výška nad deskou (mm); chybí = 0 / skoro celé těleso. */
  above?(p: ItemParams): number;
  maxAbove?(p: ItemParams): number;
  /** Výška horního okraje, který sedí v desce (mm od počátku kusu); chybí = vršek těles (baterie by ho zvedla). */
  rim?(p: ItemParams): number;
}

/** Osazení po dosazení výchozích hodnot; `above` jen u zapuštěného. */
export interface ResolvedSeating {
  readonly kind: SeatingKind;
  readonly above?: number;
}

/** Osazení na tvaru kusu: `face` = výška líce v soustavě kusu (horní líc desky, u „pod desku“ spodní). */
export interface SeatedFace {
  readonly kind: SeatingKind;
  readonly face: number;
}
