// Balíček schránky pro kopii mezi projekty (docs/STAV-kopie-mezi-projekty.md; Revit Copy / Paste mezi projekty,
// Archicad modul). Nese plná data: vybrané prvky a vše, na čem závisejí (typy, skladby, materiály, šrafy,
// sady pravidel, skupiny anotací), jako malý model ve tvaru projektu – projde stejnými migracemi (základ 9).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds } from '../transform/types.ts';

/** Značka formátu balíčku (soubor i schránka prohlížeče). */
export const CLIP_FORMAT = 'bim-light-vyber';

/** Přípona souboru s výběrem (jako modul v Archicadu: Uložit výběr jako modul). */
export const CLIP_EXTENSION = '.bimmod';

export interface ClipSource {
  readonly projectId: Id;
  readonly projectName: string;
}

export interface ClipPackage {
  readonly format: typeof CLIP_FORMAT;
  /** Odkud výběr pochází (hláška při vložení; stejný projekt = vložení kopií originálů). */
  readonly source: ClipSource;
  /** Podlaží výběru v balíčku (výšky se při vložení přepočítají na cílové podlaží). */
  readonly storeyId: Id;
  /** Základní bod (střed obálky úchytů), ke kterému se vztahuje místo vložení. */
  readonly base: Vec2;
  /** Vybrané prvky (klíče jako u selection.copy); otvory ve stěnách a zábradlí schodiště jdou s nimi. */
  readonly selection: SelectionIds;
  /** Malý model se vším potřebným, ve verzi `model.schemaVersion`. */
  readonly model: Model;
}

/** Co se při vložení stane s jednou definicí (typ, materiál, skladba, šrafa…). */
export interface DefinitionUse {
  /** Část modelu („wallTypes“, „materials“, „display.hatches“…). */
  readonly part: string;
  readonly name: string;
  /**
   * reuse = v projektu už je (stejný obsah), add = přidá se, rename = přidá se pod novým názvem; jen u
   * Převzít nastavení: overwrite = přepíše definici projektu (id zůstane), skip = projekt má pod stejným
   * názvem jiný obsah a ponechá si ho.
   */
  readonly action: 'reuse' | 'add' | 'rename' | 'overwrite' | 'skip';
  /** Název v cílovém projektu (u rename nový). */
  readonly as: string;
  /** Id definice ve zdroji a v cílovém projektu. */
  readonly sourceId: Id;
  readonly targetId: Id;
  /** Otisk obsahu po převzetí (theirs) a obsahu, který má projekt teď (ours) – jen s `fingerprint`. */
  readonly theirs?: string;
  readonly ours?: string;
}
