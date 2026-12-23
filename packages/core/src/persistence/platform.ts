// Rozhraní „platforma“ (základ 13): jediná cesta k souborům a systému.
// Jádro zná jen toto rozhraní; prohlížeč (teď) a Tauri (později) ho implementují mimo jádro.

/** Soubor nainstalovaného písma s řezem. */
export interface PlatformFont {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly data: Uint8Array;
}

/** Dotaz na povolenou službu (navrh-teren 3.1): vždy GET, bez cookies a bez adresy stránky. */
export interface DownloadRequest {
  readonly url: string;
  /** Větší odpověď se nedočte a skončí chybou. */
  readonly maxBytes: number;
  readonly timeoutMs: number;
}

export interface Platform {
  /** Přečte textový soubor; neexistující soubor = chyba. */
  readText(path: string): Promise<string>;
  /** Bezpečný zápis: nejdřív dočasný soubor, pak nahrazení (OneDrive nikdy nevidí půl souboru). */
  writeTextAtomic(path: string, text: string): Promise<void>;
  /** Zapíše binární soubor (PDF) stejně bezpečně; prohlížeč ho stáhne. */
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
  exists(path: string): Promise<boolean>;
  /** Soubory ve složce (jen názvy). */
  list(dir: string): Promise<string[]>;
  remove(path: string): Promise<void>;
  /** Aktuální čas (kvůli datovaným verzím; v testech pevný). */
  now(): Date;
  /**
   * Jména rodin písem nainstalovaných v systému (výběr písma výkresu, pokyn uživatele 2026-11-30), seřazená.
   * Systém je nedá nebo uživatel nepovolí = prázdný seznam (UI nabídne běžná písma a ruční zadání).
   */
  listFonts(): Promise<readonly string[]>;
  /** Soubory písem jedné rodiny (vložení do PDF); systém je nedá = prázdný seznam. */
  readFont(family: string): Promise<readonly PlatformFont[]>;
  /**
   * Stáhne odpověď služby. Adresu mimo pevný seznam (`isAllowedUrl`) platforma odmítne; chyba sítě a stav
   * mimo 200 = výjimka, vypršelý čas výjimka se jménem `TimeoutError`. Platforma bez sítě metodu nemá.
   */
  download?(req: DownloadRequest): Promise<Uint8Array>;
}
