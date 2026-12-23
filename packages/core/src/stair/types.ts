// Schodiště (katalog-schodiste-zabradli.md; nové pojetí navrh-schodiste-ai-2-rozhodnuti.md, etapa K1a).
// Uložený je záměr: stopa ze zón (footprint.ts), pravidla dělení se špendlíky, vazba výšky na podlaží a typ;
// kostra (stupně, podesty) se počítá (základ 4, skeleton.ts). Zadaná čára se šířkou zůstává jako rychlé
// vytvoření stopy (footprint-from-line.ts).
// Typ (IfcStairType, základ 21) nese pravidla stupně (max. výška, min. hloubka – Ardit „Schodiště 170/290“),
// konstrukci a zobrazení v půdorysu. Normová pravidla (ČSN 73 4130) jsou data v projektu „k ověření“.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { HeightBinding } from '../model/height.ts';
import type { Status, VariantRef } from '../model/types.ts';
import type { StairDivision, StairFootprintFrom, StairStepOverride, StairZone } from './footprint.ts';
import type { StairAssembly } from './parts/types.ts';
import type { StairPlanMark } from './plan-mark.ts';
import type { WinderMethod } from './winders.ts';

/** Kde leží zadaná čára v šířce ramene (Ardit „Výstupní čára“ vlevo / osa / vpravo, Revit Location Line). */
export type StairLineAt = 'left' | 'center' | 'right';
export const STAIR_LINE_AT: readonly StairLineAt[] = ['left', 'center', 'right'];

/** Co je v zalomení čáry (Ardit „V zalomení“): podesta, nebo zabíhavé stupně (S4a, na každém lomu zvlášť). */
export type StairCorner = 'landing' | 'winders';
export const STAIR_CORNERS: readonly StairCorner[] = ['landing', 'winders'];

/**
 * Nosná konstrukce (připomínka uživatele 2026-12-02, Revit Monolithic / Assembled stair): `slab` = monolitické
 * (ŽB deska ramene se stupni), `carriage` = trámové / schodnicové (jedna nebo dvě schodnice pod stupni, Revit
 * Carriage), `cantilever` = konzolové (stupně vetknuté do stěny, bez spodní podpory), `stringers` = s bočními
 * schodnicemi (stupně uložené mezi dvěma bočními schodnicemi, Revit Stringer).
 */
export type StairStructure = 'slab' | 'carriage' | 'cantilever' | 'stringers';
export const STAIR_STRUCTURES: readonly StairStructure[] = ['slab', 'carriage', 'cantilever', 'stringers'];
export const STAIR_STRUCTURE_NAMES: Readonly<Record<StairStructure, string>> = {
  slab: 'Monolitické',
  carriage: 'Trámové (schodnicové)',
  cantilever: 'Konzolové',
  stringers: 'S bočními schodnicemi',
};

/** Zábradlí po nakreslení (Ardit; vytvoří se až se zábradlím v S3). */
export type StairRailings = 'none' | 'left' | 'right' | 'both';
export const STAIR_RAILINGS: readonly StairRailings[] = ['none', 'left', 'right', 'both'];

/**
 * Nášlapy (cílový vzor uživatele: otevřené dřevěné stupně na ocelové schodnici). Materiál nášlapu je zvlášť
 * od nosné konstrukce; `thickness` 0 = nášlap je povrch monolitické desky. `open` = bez podstupnic.
 */
export interface StairTreads {
  readonly open: boolean;
  readonly thickness: number;
  /** Přesah nášlapu přes nižší stupeň (mm). */
  readonly nosing: number;
  readonly materialId: Id | null;
}

/** Schodnice: pod stupni (carriage – jedna středová / dvě, rovná / zubová), nebo boční (stringers – po stranách). */
export interface StairStringers {
  readonly layout: 'sides' | 'center';
  readonly shape: 'straight' | 'sawtooth';
  /** Tloušťka (šířka) schodnice – plech / profil (mm). */
  readonly width: number;
  /** Výška schodnice kolmo ke sklonu pod hranou stupně (mm). */
  readonly depth: number;
  /** Odsazení boční schodnice od okraje ramene (mm). */
  readonly inset: number;
  readonly materialId: Id | null;
}

/** Podesta: deska (monolit), nebo rám s pochozí vrstvou z materiálu nášlapů (ocelové schodiště). */
export type StairLandingKind = 'slab' | 'frame';

/** Podpora schodiště (díl schodiště, IfcColumn / IfcMember): sloupek pod podestou nebo ramenem. */
export interface StairSupport {
  /** Poloha osy sloupku v půdorysu. */
  readonly point: Vec2;
  /** Profil z typů trámů (ocelové profily, beamType.list); null = výchozí jekl. */
  readonly beamTypeId: Id | null;
  /** Spodek sloupku pod úrovní nástupu (mm; kladně = níž, např. k terénu). */
  readonly bottomOffset: number;
  /** Betonová patka pod sloupkem (IfcFooting). */
  readonly footing: boolean;
}

/** Patka pod nástupem (betonový blok, IfcFooting): rozměry v mm. */
export interface StairFooting {
  readonly length: number;
  readonly width: number;
  readonly height: number;
}

/** Zobrazení v půdorysu (Ardit, typ; kreslí se až v S2). */
export interface StairPlanDisplay {
  /** both = obě části se zlomem v rovině řezu, below / above = jen část pod / nad, all = celé plně. */
  readonly show: 'both' | 'below' | 'above' | 'all';
  /** Rovina řezu nad nástupem (mm); null = rovina řezu pohledu. */
  readonly cutAbove: number | null;
  /** Čára řezu (zlomu); default = podle značky ve stylu pohledu (stair/symbol.ts, ČSN: se zalomením). */
  readonly cutLine: 'default' | 'double' | 'single' | 'none';
  /** Úhel čáry řezu k ose ramene (°). */
  readonly cutAngle: number;
  /** Výstupní čára s kroužkem a šipkou. */
  readonly walkline: boolean;
}

/** Sada normových pravidel (katalog 11; hodnoty z druhotných zdrojů, `verified` až po kontrole uživatelem). */
export interface StairRules {
  readonly id: Id;
  readonly name: string;
  /** Zdroj (norma a článek / učebnice). */
  readonly source: string;
  readonly verified: boolean;
  /** Krok 2h + b: cíl a rozmezí (mm). */
  readonly stepTarget: number;
  readonly stepMin: number;
  readonly stepMax: number;
  /** Výška stupně h nejvýš (mm). */
  readonly riserMax: number;
  /** Šířka stupně b nejméně (mm). */
  readonly treadMin: number;
  /** Sklon ramene nejvýš (°). */
  readonly slopeMax: number;
  /** Počet stupňů (výšek) v rameni. */
  readonly risersMin: number;
  readonly risersMax: number;
  /** Čistá šířka ramene nejméně (mm). */
  readonly widthMin: number;
  /** Podchodná výška: 1500 + 750 / cos α, nejméně (mm). */
  readonly headroomMin: number;
  /** Nejmenší šířka zabíhavého (kosého) stupně v nejužším místě (mm; ČSN 73 4130 – 130). */
  readonly winderMin: number;
  /** Sada nic nehlásí (stávající schodiště mimo normu, rozhodnutí C2) – kontrola vrátí prázdný seznam. */
  readonly silent: boolean;
  /** Prostor před dveřmi na každou stranu stěny, kde nesmí být stupně (mm; chybí = 1000, kontrola kolizí K3). */
  readonly doorClearance?: number;
  /** Klíč v knihovně (původ, základ 21). */
  readonly key?: string;
}

/** Typ schodiště (IfcStairType). */
export interface StairType {
  readonly id: Id;
  readonly name: string;
  /** Značka typu (SCH1, SCH2…). */
  readonly mark: string;
  /** Max. výška stupně (mm) – počet stupňů je nejmenší, při kterém h ≤ tato hodnota. */
  readonly riserMax: number;
  /** Min. hloubka (šířka) stupně b (mm); b = 630 − 2h, ale ne méně. */
  readonly treadMin: number;
  readonly structure: StairStructure;
  /** Tloušťka desky ramene a podesty kolmo (mm). */
  readonly slabThickness: number;
  /** Materiál nosné konstrukce (deska, schodnice). */
  readonly materialId: Id | null;
  readonly treads: StairTreads;
  readonly stringers: StairStringers;
  readonly landing: StairLandingKind;
  /** Sada normových pravidel pro kontrolu. */
  readonly rulesId: Id;
  readonly plan: StairPlanDisplay;
  /**
   * Skladba dílů (K2, rozhodnutí C7): když je, kreslí se díly (stair/parts/) a pole konstrukce výše se z ní
   * odvozují (parts/sync.ts); chybí / null = dosavadní konstrukce `structure`.
   */
  readonly assembly?: StairAssembly | null;
  /** Popis do výpisu; chybí = název typu. */
  readonly description?: string;
  readonly source?: { readonly libraryId: string; readonly itemId: string; readonly version: number };
}

/** Schodiště (IfcStair); kategorie `stair`. */
export interface Stair {
  readonly id: Id;
  readonly ifcClass: 'IfcStair';
  readonly category: 'stair';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  /** Podlaží, kde schodiště začíná (= height.baseStoreyId). */
  readonly storeyId: Id;
  readonly typeId: Id;
  /**
   * Stopa ze zón od nástupu k výstupu (navrh-schodiste-2, rozhodnutí C1) – uložený tvar; je pevná, dělení
   * stupňů se jí přizpůsobuje. `footprintFrom` = `line`: vznikla z čáry níž a `stair.update` s čárou, šířkou
   * nebo lomy ji vytvoří znovu; `zones`: zadaná po zónách (`stair.setFootprint`), čára je pak jen její osa.
   */
  readonly footprint: readonly StairZone[];
  readonly footprintFrom: StairFootprintFrom;
  /** Pravidla dělení stupňů (počet výšek, b, napojení nahoře, výstupní čára). */
  readonly division: StairDivision;
  /** Výjimky stupňů podle čísla výšky od nástupu (úroveň nášlapu, připíchnutá hrana). */
  readonly steps: Readonly<Record<string, StairStepOverride>>;
  /** Zadaná čára v půdorysu od nástupu k výstupu (lomená, nejméně 2 body) – rychlé vytvoření stopy. */
  readonly points: readonly Vec2[];
  readonly lineAt: StairLineAt;
  /** Čistá šířka ramene (mm). */
  readonly width: number;
  /** Co je v každém vnitřním bodě čáry (délka = počet bodů − 2). */
  readonly corners: readonly StairCorner[];
  /** Metoda vyrovnání zabíhavých stupňů (katalog-schodiste 14): úměrnosti / rozvinutí. */
  readonly winderMethod: WinderMethod;
  /** Hloubka mezipodesty v rovném lomu (mm); v pravoúhlém zalomení je podesta čtverec šířky ramene. */
  readonly landingDepth: number;
  /** Spodek = podlaží + posun (Ardit „Úroveň“), vršek = podlaží + 1 (Ardit „prázdné = podlaží“) nebo výška. */
  readonly height: HeightBinding;
  readonly railings: StairRailings;
  /** Podpory (sloupky pod podestou) – díly schodiště, jdou s ním (cílový vzor uživatele). */
  readonly supports: readonly StairSupport[];
  /** Patka pod nástupem; null = schodiště stojí na podlaze. */
  readonly startFooting: StairFooting | null;
  /** Stěna, do které jsou vetknuté stupně konzolového schodiště (uložená vazba, základ 24); null = žádná. */
  readonly wallId: Id | null;
  /** Ruční úprava značky v půdorysu – zlom na stupni, popis posunutý (E11, K5b); chybí = výchozí. */
  readonly planMark?: StairPlanMark;
}
