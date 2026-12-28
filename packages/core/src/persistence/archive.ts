// Úložiště verzí projektu (sekce 17 a 17a): průběžné ukládání do prohlížeče (IndexedDB), později na disk
// (Tauri). Jádro zná jen toto rozhraní; implementace jsou mimo jádro (prohlížeč) nebo v paměti (testy).

/** Druh verze: průběžná (po změně), ruční (Uložit, datovaná), původní (před migrací), otevřená (ze souboru). */
export type VersionKind = 'auto' | 'manual' | 'original' | 'opened';

/** Záznam o projektu v úložišti; `head` = ukazatel na poslední dobrou verzi. */
export interface ArchiveMeta {
  /** Klíč projektu = GlobalId projektu (model.project.id). */
  readonly key: string;
  readonly name: string;
  readonly head: string | null;
  /** Čas poslední verze (ISO). */
  readonly updatedAt: string;
  /** Změny, které ještě nejsou uložené do souboru (nabídka obnovy po pádu). */
  readonly dirty: boolean;
  /** Název souboru projektu, když byl uložen nebo otevřen ze souboru. */
  readonly fileName?: string;
  /** Klíč ukázky, ze které projekt vznikl (ukázka = samostatný projekt). */
  readonly sample?: string;
  /** Verze, jejíž obnovu uživatel odložil („Teď ne“); práce je dál neuložená, jen se při startu nenabízí. */
  readonly postponed?: string;
}

export interface ArchiveVersionInfo {
  readonly id: string;
  readonly key: string;
  /** Čas vzniku (ISO). */
  readonly createdAt: string;
  readonly kind: VersionKind;
  readonly schemaVersion: number;
  /** Velikost textu ve znacích. */
  readonly size: number;
  /** Název datované verze („Projekt_2026-11-21_0915.bim“) u ručního uložení. */
  readonly label?: string;
  /** Otisk celého textu projektu (stejný obsah v okně Zálohy jen jednou); starší verze ho nemají. */
  readonly stamp?: string;
  /** Klíče snímků, které text verze jen odkazuje (archive-images.ts). */
  readonly images?: readonly string[];
}

/** Letecké snímky projektů uložené mimo verze; klíč začíná `<projekt>/`. */
export interface ArchiveImages {
  keys(project: string): Promise<string[]>;
  get(key: string): Promise<string | undefined>;
  put(key: string, data: string): Promise<void>;
  remove(key: string): Promise<void>;
  removeProject(project: string): Promise<void>;
}

export interface ArchiveVersion extends ArchiveVersionInfo {
  readonly text: string;
}

/** Odhad místa v úložišti v bajtech (navigator.storage.estimate). */
export interface StorageEstimate {
  readonly usage: number;
  readonly quota: number;
}

export interface ArchiveStore {
  listMeta(): Promise<ArchiveMeta[]>;
  getMeta(key: string): Promise<ArchiveMeta | undefined>;
  putMeta(meta: ArchiveMeta): Promise<void>;
  /** Verze projektu bez textu, od nejstarší. */
  listVersions(key: string): Promise<ArchiveVersionInfo[]>;
  getVersion(id: string): Promise<ArchiveVersion | undefined>;
  putVersion(version: ArchiveVersion): Promise<void>;
  removeVersion(id: string): Promise<void>;
  /** Smaže projekt i všechny jeho verze. */
  removeProject(key: string): Promise<void>;
  /** Odhad místa; undefined = prohlížeč neumí. */
  estimate(): Promise<StorageEstimate | undefined>;
  /** Požádá o trvalé úložiště (prohlížeč pak data sám nemaže); vrací, zda je trvalé. */
  persist(): Promise<boolean>;
  /** Snímky zvlášť; úložiště bez nich ukládá verze celé. */
  readonly images?: ArchiveImages;
}

/** Chyba úložiště kvůli místu (QuotaExceededError v prohlížeči). */
export class QuotaError extends Error {
  constructor(message = 'V úložišti prohlížeče není dost místa') {
    super(message);
    this.name = 'QuotaError';
  }
}

export const isQuotaError = (e: unknown): boolean =>
  e instanceof QuotaError || (e instanceof Error && /quota/i.test(`${e.name} ${e.message}`));
