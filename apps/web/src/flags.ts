// Přepínače funkcí (feature flags, docs/postup-ci-prepinace.md, průzkum docs/vyzkum-postup-ai.md 4.4): nová
// funkce je v `main` a na webu, ale vypnutá, dokud ji nezapne adresa …/BIM-light/?flags=nazev,dalsi (jde
// spojit s ?ukazka=klíč). Přepínač je dluh: každý má vlastníka a datum platnosti, test po datu spadne a aktivních
// smí být nejvýš MAX_FLAGS. Jádro (packages/core) adresu nečte – hodnotu přepínače dostane jako parametr.
//
// Návod (podrobně docs/postup-ci-prepinace.md, část 4):
//  - Přidat: záznam do FLAGS (jméno malými písmeny s pomlčkami, vlastník, platnost typicky 1–2 týdny); v kódu
//    webu `flag('jmeno')`, do jádra jako parametr (`{ novaSrafa: flag('nova-srafa') }`); test jádra zkusí obě
//    hodnoty, e2e test se zapnutým přepínačem jen na scéně, které se týká. Sloučit do main i vypnuté (auto/…).
//  - Ke schválení: odkaz …/BIM-light/?flags=jmeno&ukazka=klic (produkční web).
//  - Zapnout natrvalo (po schválení): smazat větev kódu „vypnuto“, volání flag('jmeno') a záznam z FLAGS.
//  - Odstranit: nejpozději den po `until` (test spadne) – zapnout natrvalo, nebo funkci smazat.

export interface FeatureFlag {
  /** Jméno v adrese: malá písmena, číslice a pomlčky. */
  readonly name: string;
  /** Co přepínač zapíná (ukáže se v hlášce nahoře). */
  readonly description: string;
  /** Kdo přepínač zavedl a odstraní (session / oblast). */
  readonly owner: string;
  /** Poslední den platnosti RRRR-MM-DD; den poté test spadne – přepínač zapnout natrvalo, nebo smazat. */
  readonly until: string;
  /** Schváleno: zapnuto výchozně i bez adresy (kód přepínače se smaže později). */
  readonly defaultOn?: boolean;
}

/** Nejvýš tolik přepínačů najednou (průzkum 4.4, Fowler: přepínače jsou dluh). */
export const MAX_FLAGS = 5;

export const FLAGS: readonly FeatureFlag[] = [
  {
    name: 'rozhrani-drobnosti',
    description: 'drobnosti rozhraní R8: Zpět po prohlížení a v oknech, skrytí kót v řezu, ikona Značka 2D',
    owner: 'rozhrani',
    until: '2027-01-11',
  },
  {
    name: 'znacky-menu',
    description:
      'okno Knihovna › Značky 2D (Z2): menu značek s kategoriemi, náhledy a vložením klikem či tažením',
    owner: 'znacky',
    until: '2027-01-03',
    defaultOn: true,
  },
  {
    name: 'rozhrani-sekce',
    description: 'pravý panel se šesti sekcemi a jednou Knihovnou, na malém okně vyjíždí (R6)',
    owner: 'pravy-panel',
    until: '2027-01-15',
    defaultOn: true,
  },
  {
    name: 'podhledy-zarizeni',
    description:
      'podhled › Přidat › Do podhledu (P7): bodovky v řadě na míry, svítidla, výustka, dvířka, hlásič',
    owner: 'podhledy',
    until: '2027-01-11',
    defaultOn: true,
  },
  {
    name: 'podhledy-vypisy',
    description:
      'podhled › Nastavit › Otevřít výpis (P8): výměry do rozpočtu a IFC s podhledem v místnosti po částech',
    owner: 'podhledy',
    until: '2027-01-11',
  },
];

export const FLAGS_PARAM = 'flags';

export interface FlagsFromUrl {
  /** Známé přepínače zapnuté adresou. */
  readonly on: ReadonlySet<string>;
  /** Jména z adresy, která žádný přepínač nemá (překlep, přepínač už smazaný). */
  readonly unknown: readonly string[];
}

/** Přepínače z adresy stránky `?flags=a,b`. */
export function parseFlags(search: string, known: readonly FeatureFlag[] = FLAGS): FlagsFromUrl {
  const raw = new URLSearchParams(search).getAll(FLAGS_PARAM).join(',');
  const names = raw
    .split(',')
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);
  const valid = new Set(known.map((f) => f.name));
  return {
    on: new Set(names.filter((n) => valid.has(n))),
    unknown: [...new Set(names.filter((n) => !valid.has(n)))],
  };
}

const current: FlagsFromUrl =
  typeof location === 'undefined' ? { on: new Set(), unknown: [] } : parseFlags(location.search);

/** Je přepínač zapnutý v této stránce? Jméno mimo FLAGS je chyba programu (překlep v kódu). */
export function flag(name: string): boolean {
  if (!FLAGS.some((f) => f.name === name)) throw new Error(`Přepínač „${name}“ není v FLAGS (flags.ts).`);
  return current.on.has(name) || FLAGS.some((f) => f.name === name && f.defaultOn === true);
}

/** Přepínače zapnuté adresou a neznámá jména (pro hlášku nahoře). */
export function flagsFromPage(): FlagsFromUrl {
  return current;
}

/** Problémy seznamu přepínačů ke dni `today` (RRRR-MM-DD): prošlá platnost, počet, tvar jména, duplicity. */
export function flagProblems(flags: readonly FeatureFlag[], today: string): string[] {
  const problems: string[] = [];
  if (flags.length > MAX_FLAGS) problems.push(`Přepínačů je ${flags.length}, nejvýš ${MAX_FLAGS}.`);
  const seen = new Set<string>();
  for (const f of flags) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.name))
      problems.push(`Jméno „${f.name}“ není malými písmeny s pomlčkami.`);
    if (seen.has(f.name)) problems.push(`Přepínač „${f.name}“ je v seznamu dvakrát.`);
    seen.add(f.name);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.until))
      problems.push(`Přepínač „${f.name}“: datum „${f.until}“ není RRRR-MM-DD.`);
    else if (f.until < today)
      problems.push(
        `Přepínač „${f.name}“ (vlastník ${f.owner}) platil do ${f.until}: zapněte funkci natrvalo, nebo ji smažte.`,
      );
    if (!f.owner.trim()) problems.push(`Přepínač „${f.name}“ nemá vlastníka.`);
  }
  return problems;
}
