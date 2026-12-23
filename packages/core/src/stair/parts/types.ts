// Skladba schodiště (navrh-schodiste-ai-2 část 2.7, rozhodnutí C6, C7; etapa K2): typ schodiště nese seznam
// dílů ze stavebnice – těleso pod stupni (`body`), pás po čáře (`stringer`), plát na stupni (`tread`) a čelo
// stupně (`riser`). Každý díl má vlastní materiál a rozměry a upravuje se sám (bod 6 uživatele: monolit
// a na něm dřevo, upravitelné zvlášť). Díly se nasazují na kostru (stupně a podesty), tvar se počítá (základ 4).
// Nosné díly (body, stringer) mají zakončení dole a nahoře (C6): jen tvar konce a uložení „nosná na nosnou“,
// žádné tělesové operace s okolními prvky (U5).
import type { Id } from '../../ids/index.ts';

export type StairPartKind = 'body' | 'stringer' | 'tread' | 'riser' | 'member';
export const STAIR_PART_KINDS: readonly StairPartKind[] = ['body', 'stringer', 'tread', 'riser', 'member'];
export const STAIR_PART_KIND_NAMES: Readonly<Record<StairPartKind, string>> = {
  body: 'Těleso pod stupni',
  stringer: 'Schodnice (pás)',
  tread: 'Stupnice / nášlap',
  riser: 'Podstupnice / čelo',
  member: 'Prut (vřeteno)',
};

/**
 * Tvar konce nosného dílu (Archicad *Zakončení konstrukce*, Revit *Base / Top connection*):
 * `horizontal` = uložení na nosnou desku (vodorovná dosedací plocha v nosné úrovni, nejméně `length`),
 * `vertical` = do líce (svislý řez v rovině první podstupnice / hrany stropu, díl visí na nosníku či stěně),
 * `notch` = ozub (svislý řez a nos délky `length` a výšky půl dílu pod nosnou úrovní, leží na ozubu desky).
 */
export type StairEndShape = 'horizontal' | 'vertical' | 'notch';
export const STAIR_END_SHAPES: readonly StairEndShape[] = ['horizontal', 'vertical', 'notch'];

export interface StairEnd {
  readonly shape: StairEndShape;
  /** O kolik je nosná úroveň pod hotovou podlahou (skladba podlahy – nosná na nosnou, mm). */
  readonly depth: number;
  /** Nosnou úroveň vzít ze skladby podlahy v modelu (nosná deska u nástupu / výstupu); bez desky platí `depth`. */
  readonly auto?: boolean;
  /** Délka dosedací plochy nebo ozubu (mm). */
  readonly length: number;
}

interface PartBase {
  /** Klíč dílu ve skladbě (body, tread, stringer-1…); stálý, příkazy se na něj odkazují. */
  readonly id: string;
  readonly name: string;
  /** Materiál dílu; null = materiál typu. */
  readonly materialId: Id | null;
  /** Ramena, na kterých díl je (čísla od 1); null = všechna, prázdné = jen podesty. */
  readonly flights: readonly number[] | null;
  /** Díl pokračuje na podestách (deska, pochozí vrstva, rám). */
  readonly landings: boolean;
}

/** Spodek tělesa: rovnoběžně se sklonem (deska), zubatý (lomenice), vodorovně (plné stupně, na terénu). */
export type StairBodyBottom = 'parallel' | 'stepped' | 'horizontal';
export const STAIR_BODY_BOTTOMS: readonly StairBodyBottom[] = ['parallel', 'stepped', 'horizontal'];

/** Těleso pod stupni: ŽB deska ramene se stupni, lomenice, plné stupně; na podestě deska. */
export interface StairBodyPart extends PartBase {
  readonly kind: 'body';
  /** Tloušťka desky kolmo ke sklonu (u zubatého spodku svisle i vodorovně; mm). */
  readonly thickness: number;
  readonly bottom: StairBodyBottom;
  readonly foot: StairEnd;
  readonly head: StairEnd;
}

/** Schodnice: `side` = boční (stupně mezi nimi), `under` = pod stupni (středové pásy, počet a odsazení). */
export interface StairStringerPart extends PartBase {
  readonly kind: 'stringer';
  readonly position: 'side' | 'under';
  /** Boční: která strana (každá strana může být jiný díl). */
  readonly sides: 'both' | 'left' | 'right';
  /** Pod stupni: počet pásů (1 = v ose, víc = rovnoměrně mezi krajními). */
  readonly count: number;
  /** Odsazení vnějšího líce krajního pásu od okraje ramene (mm). */
  readonly offset: number;
  /** Tloušťka (šířka) pásu / plechu (mm). */
  readonly width: number;
  /** Výška pásu kolmo ke sklonu (mm). */
  readonly depth: number;
  /** Boční: horní hrana nad čárou předních hran stupňů (mm). */
  readonly above: number;
  /** Pod stupni: rovná / zubová (pilová) horní hrana. */
  readonly shape: 'straight' | 'sawtooth';
  readonly foot: StairEnd;
  readonly head: StairEnd;
}

/** Stupnice (nášlap) – deska na stupni; u tělesa obklad navrchu (těleso se o tloušťku sníží). */
export interface StairTreadPart extends PartBase {
  readonly kind: 'tread';
  readonly thickness: number;
  /** Přesah přes nižší stupeň (mm). */
  readonly nosing: number;
  /** Odsazení od okraje ramene (mm); záporné = přesah do stran. Mezi bočními schodnicemi se nepoužije. */
  readonly sideOffset: number;
}

/** Podstupnice (čelo stupně); u tělesa obklad čela (těleso ustoupí o tloušťku). */
export interface StairRiserPart extends PartBase {
  readonly kind: 'riser';
  readonly thickness: number;
}

/** Prut (K4b): zatím vřeteno – svislá trubka ve středu oblouku ramene, nese klínové stupně. */
export interface StairMemberPart extends PartBase {
  readonly kind: 'member';
  /** Kde prut stojí: `center` = ve středu oblouku ramene (vřeteno). */
  readonly at: 'center';
  /** Průměr trubky (mm). */
  readonly diameter: number;
  /** Přesah nad stupnici posledního stupně ramene (mm). */
  readonly extend: number;
  /** Uložení dole (nosná úroveň pod podlahou). */
  readonly foot: StairEnd;
}

export type StairPart = StairBodyPart | StairStringerPart | StairTreadPart | StairRiserPart | StairMemberPart;

/** Skladba = pojmenovaný seznam dílů typu (`key` = původ v knihovně skladeb, null = vlastní). */
export interface StairAssembly {
  readonly key: string | null;
  readonly name: string;
  readonly parts: readonly StairPart[];
}

export const END_DEFAULT: StairEnd = { shape: 'vertical', depth: 0, length: 0 };
export const FOOT_DEFAULT: StairEnd = { shape: 'horizontal', depth: 0, length: 0 };

const base = (id: string, kind: StairPartKind): PartBase => ({
  id,
  name: STAIR_PART_KIND_NAMES[kind],
  materialId: null,
  flights: null,
  landings: true,
});

/** Výchozí díl daného druhu (hodnoty z praxe, navrh-schodiste-ai-2 část 2.7). */
export function defaultPart(kind: StairPartKind, id: string): StairPart {
  const b = base(id, kind);
  if (kind === 'body')
    return { ...b, kind, thickness: 150, bottom: 'parallel', foot: FOOT_DEFAULT, head: END_DEFAULT };
  if (kind === 'stringer')
    return {
      ...b,
      kind,
      landings: false,
      position: 'under',
      sides: 'both',
      count: 2,
      offset: 150,
      width: 15,
      depth: 200,
      above: 60,
      shape: 'straight',
      foot: FOOT_DEFAULT,
      head: END_DEFAULT,
    };
  if (kind === 'tread') return { ...b, kind, thickness: 40, nosing: 0, sideOffset: 0 };
  if (kind === 'member')
    return { ...b, kind, landings: false, at: 'center', diameter: 160, extend: 1000, foot: FOOT_DEFAULT };
  return { ...b, kind, thickness: 20 };
}

/** Díly daného druhu ve skladbě. */
export const partsOfKind = <K extends StairPartKind>(
  parts: readonly StairPart[],
  kind: K,
): Extract<StairPart, { kind: K }>[] =>
  parts.filter((p) => p.kind === kind) as Extract<StairPart, { kind: K }>[];

/** Deska, která je jen na podestách (na žádném rameni): podesta schodiště bez nosného tělesa. */
export const isLandingOnly = (p: StairPart): boolean => p.flights?.length === 0;

/** Nosné těleso ramene (ne deska podesty). */
export const flightBody = (parts: readonly StairPart[]): StairBodyPart | undefined =>
  partsOfKind(parts, 'body').find((p) => !isLandingOnly(p));

/** Díl leží na rameni (index od 0). */
export const onFlight = (p: StairPart, flight: number): boolean =>
  !p.flights || p.flights.includes(flight + 1);
