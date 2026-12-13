// Informace o projektu (návrh výkresových listů 3.2, etapa V1): údaje projektu na jednom místě, odkud je bere
// razítko výkresu (V2) a IFC. Pevná pole mají klíč, který program zná; vlastní pole si přidá uživatel.

/** Skupiny formuláře (pořadí = pořadí v panelu ⌂ Informace o projektu). */
export type InfoGroupKey =
  'project' | 'building' | 'client' | 'office' | 'designers' | 'owner' | 'presentation';

/**
 * Druh pole: řádek textu, víc řádků, datum (RRRR-MM-DD), stupeň dokumentace (výběr nebo vlastní text),
 * obrázek (logo kanceláře jako data URL PNG / JPEG / SVG, výkresy V3).
 */
export type InfoFieldKind = 'text' | 'multiline' | 'date' | 'stage' | 'image';

/** Pevné pole: klíč, popisek, skupina, druh a krátká nápověda (i). */
export interface InfoFieldDef {
  readonly key: string;
  readonly label: string;
  readonly group: InfoGroupKey;
  readonly kind: InfoFieldKind;
  readonly help: string;
}

/** Vlastní pole uživatele: klíč se při přejmenování nemění (razítko odkazuje klíčem, rozhodnutí 4.6). */
export interface InfoCustomField {
  readonly key: string;
  readonly label: string;
  readonly group: InfoGroupKey;
  readonly multiline?: boolean;
}

/**
 * Uložené údaje: hodnoty podle klíče pole (víc řádků odděleno „\n“; prázdné se neukládá) a vlastní pole
 * v pořadí. Název projektu je `project.name` (jeden zdroj), ne hodnota zde.
 */
export interface ProjectInfo {
  readonly values: Readonly<Record<string, string>>;
  readonly custom: readonly InfoCustomField[];
}

/** Pole s hodnotou pro panel a AI (dotaz project.info). */
export interface InfoFieldValue {
  readonly key: string;
  readonly label: string;
  readonly kind: InfoFieldKind;
  readonly value: string;
  readonly help?: string;
  readonly custom?: true;
}

export interface InfoGroupValues {
  readonly key: InfoGroupKey;
  readonly label: string;
  readonly fields: readonly InfoFieldValue[];
}
