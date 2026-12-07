// Půdorysná značka schodiště jako nastavení stylu pohledu (navrh-schodiste-2 část 5.1, 5.2; doplňky E8, E10;
// rozhodnutí U2, U4): „nastavení značky patří stylu pohledu, ne schodišti“. Výchozí hodnoty podle ČSN 01 3420:
// zlom jednou tenkou čarou se zalomením, výstupní čára po ramenech (na podestě se nekreslí), popis n × h × b
// u každého ramene, čísla jen prvního a posledního stupně ramene. Ostatní jsou volby (zvyky šablon).
import type { JsonSchema } from '../commands/schema.ts';
import type { Style } from '../style/types.ts';

export interface StairSymbol {
  /** Zlom v rovině řezu: čára se zalomením (ČSN), dvojitá šikmá (zvyk Archicadu), jednoduchá, žádný. */
  readonly breakLine: 'zigzag' | 'double' | 'single' | 'none';
  /** Výstupní čára i přes podestu (jedna čára s kroužkem a šipkou); výchozí po ramenech (E8). */
  readonly walkOverLanding: boolean;
  /** Popis: po ramenech n × h × b (ČSN, U2), jeden za celé schodiště, žádný. */
  readonly label: 'flights' | 'whole' | 'none';
  /** Čísla stupňů: první a poslední stupeň ramene (ČSN), všechny, žádná. */
  readonly numbers: 'ends' | 'all' | 'none';
  /** Číslování: průběžně od nejnižšího podlaží přes schodiště nad sebou (ČSN, K1c), nebo každé od 1. */
  readonly numbering: 'building' | 'stair';
  /** Popis ramen n × h × b v řezu podél sklonu (ČSN 01 3420, K5). */
  readonly sectionLabel: boolean;
  /** Podlaží nad: celé schodiště (výchozí, E10), nebo jen část nad zlomem podlaží nástupu (E12). */
  readonly upper: 'whole' | 'fromBreak';
}

export const DEFAULT_STAIR_SYMBOL: StairSymbol = {
  breakLine: 'zigzag',
  walkOverLanding: false,
  label: 'flights',
  numbers: 'ends',
  numbering: 'building',
  sectionLabel: true,
  upper: 'whole',
};

/** Značka schodiště ve stylu (chybějící položky = výchozí podle ČSN). */
export const stairSymbolOf = (style: Style | undefined): StairSymbol => ({
  ...DEFAULT_STAIR_SYMBOL,
  ...(style?.stairSymbol ?? {}),
});

/** Popis polí – příkaz style.setStairSymbol, schéma balíčku nastavení i info box (základ 15). */
export const STAIR_SYMBOL_FIELDS: Record<keyof StairSymbol, JsonSchema> = {
  breakLine: {
    type: 'string',
    enum: ['zigzag', 'double', 'single', 'none'],
    description:
      'zlom v rovině řezu: zigzag = jedna tenká čára se zalomením (ČSN 01 3420, výchozí), double = dvojitá ' +
      'šikmá, single = jednoduchá šikmá, none = bez zlomu',
  },
  walkOverLanding: {
    type: 'boolean',
    description: 'výstupní čára i přes podestu (výchozí ne: každé rameno zvlášť s kroužkem a šipkou)',
  },
  label: {
    type: 'string',
    enum: ['flights', 'whole', 'none'],
    description:
      'popis: flights = n × h × b u každého ramene (výchozí), whole = jeden za celé schodiště, none',
  },
  numbers: {
    type: 'string',
    enum: ['ends', 'all', 'none'],
    description: 'čísla stupňů: ends = první a poslední stupeň ramene (výchozí), all = všechny, none',
  },
  numbering: {
    type: 'string',
    enum: ['building', 'stair'],
    description:
      'číslování: building = průběžně od nejnižšího podlaží, schodiště nad sebou navazují (ČSN, výchozí), ' +
      'stair = každé schodiště od 1',
  },
  sectionLabel: {
    type: 'boolean',
    description: 'popis ramen n × h × b v řezu podél sklonu (výchozí ano, ČSN 01 3420)',
  },
  upper: {
    type: 'string',
    enum: ['whole', 'fromBreak'],
    description:
      'podlaží nad: whole = celé schodiště plně (výchozí), fromBreak = jen část nad zlomem podlaží nástupu ' +
      '(se zlomem, část pod zlomem se nekreslí – Archicad „od zlomu výš“)',
  },
};

export const STAIR_SYMBOL_NAMES = {
  breakLine: {
    zigzag: 'čára se zalomením (ČSN)',
    double: 'dvojitá šikmá',
    single: 'jednoduchá',
    none: 'bez zlomu',
  },
  label: { flights: 'po ramenech n × h × b (ČSN)', whole: 'jeden za schodiště', none: 'bez popisu' },
  numbers: { ends: 'první a poslední v rameni (ČSN)', all: 'všechny', none: 'bez čísel' },
  numbering: { building: 'průběžně od nejnižšího podlaží (ČSN)', stair: 'každé schodiště od 1' },
  upper: { whole: 'celé schodiště', fromBreak: 'jen od zlomu výš' },
} as const;
