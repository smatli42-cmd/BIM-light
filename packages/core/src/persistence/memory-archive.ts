// Úložiště verzí a soubory projektu v paměti: pro testy (falešná platforma) a jako vzor implementací.
import type {
  ArchiveImages,
  ArchiveMeta,
  ArchiveStore,
  ArchiveVersion,
  ArchiveVersionInfo,
  StorageEstimate,
} from './archive.ts';
import { QuotaError } from './archive.ts';
import type { BackupDir, BackupPlace } from './backup-folder.ts';
import { BACKUP_COUNT } from './backup-folder.ts';
import type { FileRef, KeepOld, ProjectFiles, ProjectPlatform } from './project-files.ts';

const info = ({ text: _text, ...rest }: ArchiveVersion): ArchiveVersionInfo => rest;

export class MemoryArchive implements ArchiveStore {
  readonly metas = new Map<string, ArchiveMeta>();
  readonly versions = new Map<string, ArchiveVersion>();
  /** Kvóta v bajtech (testy hlídání místa); undefined = neomezeno a odhad neznámý. */
  quota: number | undefined;
  /** Další zápis verze selže (test atomického zápisu). */
  failNextWrite: Error | null = null;
  persisted = false;
  persistCalls = 0;
  readonly pictures = new Map<string, string>();
  /** Zápisy snímků (test: tentýž snímek se zapíše jednou). */
  imageWrites = 0;
  readonly images: ArchiveImages = {
    keys: async (project) => [...this.pictures.keys()].filter((k) => k.startsWith(`${project}/`)),
    get: async (key) => this.pictures.get(key),
    put: async (key, data) => {
      this.imageWrites++;
      this.pictures.set(key, data);
    },
    remove: async (key) => void this.pictures.delete(key),
    removeProject: async (project) => {
      for (const k of await this.images.keys(project)) this.pictures.delete(k);
    },
  };

  usage(): number {
    let n = 0;
    for (const v of this.versions.values()) n += v.text.length;
    return n;
  }

  async listMeta() {
    return [...this.metas.values()];
  }
  async getMeta(key: string) {
    return this.metas.get(key);
  }
  async putMeta(meta: ArchiveMeta) {
    this.metas.set(meta.key, meta);
  }
  async listVersions(key: string) {
    return [...this.versions.values()].filter((v) => v.key === key).map(info);
  }
  async getVersion(id: string) {
    return this.versions.get(id);
  }
  async putVersion(v: ArchiveVersion) {
    const fail = this.failNextWrite;
    this.failNextWrite = null;
    if (fail) throw fail;
    if (this.quota !== undefined && this.usage() + v.text.length > this.quota) throw new QuotaError();
    this.versions.set(v.id, v);
  }
  async removeVersion(id: string) {
    this.versions.delete(id);
  }
  async removeProject(key: string) {
    this.metas.delete(key);
    for (const [id, v] of this.versions) if (v.key === key) this.versions.delete(id);
    await this.images.removeProject(key);
  }
  async estimate(): Promise<StorageEstimate | undefined> {
    return this.quota === undefined ? undefined : { usage: this.usage(), quota: this.quota };
  }
  async persist() {
    this.persistCalls++;
    this.persisted = true;
    return true;
  }
}

/** Soubory v paměti; `picked` = co „uživatel vybere“ v dialogu Otevřít (null = zrušit). */
export class MemoryProjectFiles implements ProjectFiles {
  readonly disk = new Map<string, string>();
  readonly refs = new Map<string, FileRef>();
  picked: string | null = null;
  /** Název, který „uživatel zadá“ v dialogu Uložit jako (null = zrušit). */
  saveAsName: string | null = 'Projekt.bim';

  async open() {
    const name = this.picked;
    const text = name === null ? undefined : this.disk.get(name);
    return name === null || text === undefined ? null : { ref: { name, writable: true }, text };
  }
  async read(ref: FileRef) {
    return this.disk.get(ref.name);
  }
  /** Data souborů pro průběžnou kontrolu a kolikrát se při ní četl obsah. */
  readonly dates = new Map<string, number>();
  contentReads = 0;

  async peek(ref: FileRef) {
    const text = this.disk.get(ref.name);
    if (text === undefined) return undefined;
    const read = async () => (this.contentReads++, text);
    return { at: this.dates.get(ref.name) ?? 0, size: text.length, text: read };
  }
  /** Další zápis souboru selže (plný disk); soubor zůstane, jak byl. */
  failSave = false;

  async save(ref: FileRef, text: string) {
    if (this.failSave) throw new Error('disk je plný');
    this.disk.set(ref.name, text);
    return ref;
  }
  /** Zálohy souborů ze staršího formátu; `failBackup` = zálohu nejde zapsat. */
  readonly backups = new Map<string, string>();
  failBackup = false;

  async backup(name: string, text: string) {
    if (this.failBackup) throw new Error('disk je plný');
    this.backups.set(name, text);
  }
  async saveAs(_suggested: string, text: string, keep: KeepOld) {
    if (this.saveAsName === null) return null;
    const old = this.disk.get(this.saveAsName);
    if (old !== undefined) await keep(this.saveAsName, old);
    this.disk.set(this.saveAsName, text);
    return { name: this.saveAsName, writable: true };
  }
  async remember(key: string, ref: FileRef) {
    this.refs.set(key, ref);
  }
  async recall(key: string) {
    return this.refs.get(key);
  }
}

/** Složka v paměti; `log` = pořadí zápisů a mazání, `failWrite` = zápis souboru, který vyhovuje, selže. */
export class MemoryDir implements BackupDir {
  readonly files = new Map<string, string>();
  readonly dirs = new Map<string, MemoryDir>();
  failWrite: ((file: string) => boolean) | undefined;

  constructor(
    readonly name: string,
    readonly log: string[] = [],
  ) {}

  async list() {
    return { files: [...this.files.keys()], dirs: [...this.dirs.keys()] };
  }
  async read(file: string) {
    return this.files.get(file);
  }
  async write(file: string, text: string) {
    if (this.failWrite?.(file)) {
      // Jako prohlížeč: soubor se založí prázdný a teprve pak se zapisuje.
      if (!this.files.has(file)) this.files.set(file, '');
      throw new Error('disk je plný');
    }
    this.log.push(`zápis ${file}`);
    this.files.set(file, text);
  }
  async remove(file: string) {
    this.log.push(`smazat ${file}`);
    this.files.delete(file);
  }
  async dir(name: string) {
    return this.dirs.get(name);
  }
  async makeDir(name: string) {
    const dir = new MemoryDir(name, this.log);
    dir.failWrite = this.failWrite;
    this.dirs.set(name, dir);
    return dir;
  }
}

/** Složka záloh v paměti; `root` undefined = nevybraná, `problem` = nejde použít. */
export class MemoryBackups implements BackupPlace {
  root: MemoryDir | undefined = new MemoryDir('Zálohy');
  problem: string | undefined;
  keep = BACKUP_COUNT;

  async count() {
    return this.keep;
  }
  async open() {
    if (this.problem) throw new Error(this.problem);
    return this.root;
  }
}

export function memoryProjectPlatform(clock: () => Date = () => new Date(), backups?: MemoryBackups) {
  const platform = { files: new MemoryProjectFiles(), archive: new MemoryArchive(), now: clock, backups };
  return platform satisfies ProjectPlatform;
}
