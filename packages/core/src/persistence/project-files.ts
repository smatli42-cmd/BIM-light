// Soubor projektu přes platformu (základ 13, sekce 17): Otevřít / Uložit / Uložit jako. V prohlížeči File System
// Access API (Chrome, Edge), jinak výběr souboru a stažení; v Tauri skutečný disk. Jádro zná jen rozhraní.
import type { ArchiveStore } from './archive.ts';
import type { BackupPlace } from './backup-folder.ts';

/** Dostane obsah souboru, který se má přepsat, a kdy byl uložený; chyba přepsání zastaví. */
export type KeepOld = (name: string, old: string, savedAt?: Date) => Promise<void>;

/** Odkaz na soubor, který platforma umí znovu přepsat (v prohlížeči FileSystemFileHandle). */
export interface FileRef {
  /** Název souboru (s příponou .bim). */
  readonly name: string;
  /** Uložení přepíše tento soubor; false = každé uložení je stažení nového souboru (Firefox, Safari). */
  readonly writable: boolean;
  /**
   * Otisk obsahu souboru, jak ho program naposledy přečetl nebo zapsal (RD-25). Liší-li se od souboru na disku,
   * změnil ho mezitím někdo jiný a Uložit se zeptá.
   */
  readonly stamp?: string | undefined;
}

/** Datum (ms) a velikost souboru při posledním přečtení obsahu. */
export interface FileSeen {
  readonly at: number;
  readonly size: number;
}

export interface ProjectFiles {
  /** Dialog Otevřít; null = uživatel zrušil. */
  open(): Promise<{ ref: FileRef; text: string } | null>;
  /** Současný obsah souboru před přepsáním; undefined = není co přepsat (soubor není, nebo se jen stahuje). */
  read(ref: FileRef): Promise<string | undefined>;
  /** Datum, velikost a na požádání obsah; nikdy se neptá na povolení. undefined = soubor není nebo se číst nesmí. */
  peek?(ref: FileRef): Promise<(FileSeen & { text(): Promise<string> }) | undefined>;
  /** Kdy byl soubor naposledy uložený; undefined = neví se. */
  savedAt?(ref: FileRef): Promise<Date | undefined>;
  /** Bezpečně přepíše soubor (dočasný soubor → nahrazení). */
  save(ref: FileRef, text: string): Promise<FileRef>;
  /**
   * Dialog Uložit jako; null = uživatel zrušil. Vybere-li uživatel existující soubor, dostane `keep` před přepsáním
   * jeho obsah; chyba `keep` přepsání zastaví. `current` = soubor otevřeného projektu: Chrome vybraný soubor
   * vyprázdní už při výběru, proto se jeho obsah čte předem. Obsah jiného vybraného souboru pak už zjistit nejde.
   */
  saveAs(suggestedName: string, text: string, keep: KeepOld, current?: FileRef): Promise<FileRef | null>;
  /** Uloží zálohu vedle práce uživatele bez dotazu (v prohlížeči do Stažených souborů). */
  backup(name: string, text: string): Promise<void>;
  /** Zapamatuje si odkaz k projektu (Poslední projekty, Uložit po obnovení stránky). */
  remember(key: string, ref: FileRef): Promise<void>;
  recall(key: string): Promise<FileRef | undefined>;
}

/** Vše, co ukládání projektu potřebuje od platformy. */
export interface ProjectPlatform {
  readonly files: ProjectFiles;
  readonly archive: ArchiveStore;
  /** Složka záloh na disku; chybí tam, kde do složek psát nejde. */
  readonly backups?: BackupPlace | undefined;
  now(): Date;
}
