// Soubor projektu přes platformu (základ 13, sekce 17): Otevřít / Uložit / Uložit jako. V prohlížeči File System
// Access API (Chrome, Edge), jinak výběr souboru a stažení; v Tauri skutečný disk. Jádro zná jen rozhraní.
import type { ArchiveStore } from './archive.ts';

/** Odkaz na soubor, který platforma umí znovu přepsat (v prohlížeči FileSystemFileHandle). */
export interface FileRef {
  /** Název souboru (s příponou .bim). */
  readonly name: string;
  /** Uložení přepíše tento soubor; false = každé uložení je stažení nového souboru (Firefox, Safari). */
  readonly writable: boolean;
}

export interface ProjectFiles {
  /** Dialog Otevřít; null = uživatel zrušil. */
  open(): Promise<{ ref: FileRef; text: string } | null>;
  /** Bezpečně přepíše soubor (dočasný soubor → nahrazení). */
  save(ref: FileRef, text: string): Promise<FileRef>;
  /** Dialog Uložit jako; null = uživatel zrušil. */
  saveAs(suggestedName: string, text: string): Promise<FileRef | null>;
  /** Zapamatuje si odkaz k projektu (Poslední projekty, Uložit po obnovení stránky). */
  remember(key: string, ref: FileRef): Promise<void>;
  recall(key: string): Promise<FileRef | undefined>;
}

/** Vše, co ukládání projektu potřebuje od platformy. */
export interface ProjectPlatform {
  readonly files: ProjectFiles;
  readonly archive: ArchiveStore;
  now(): Date;
}
