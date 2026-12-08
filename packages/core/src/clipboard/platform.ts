// Schránka a soubor s výběrem pro kopii mezi projekty (základ 13): jádro zná jen toto rozhraní. Prohlížeč ho
// plní sdíleným úložištěm karet a dialogy souborů, most k AI diskem, Tauri později systémovou schránkou.
import { nonFiniteMessage, nonFinitePath } from '../model/non-finite.ts';
import { CLIP_EXTENSION, type ClipPackage } from './types.ts';

export interface SharedClip {
  readonly text: string;
  /** Kdy byl výběr zkopírován (ms) – novější schránka vyhrává nad vlastní. */
  readonly stamp: number;
  /** Výběr nešel zabalit (okno bez stěny): jiná karta při Ctrl+V ukáže tuto hlášku, ne starší výběr. */
  readonly error?: string;
}

export interface ClipPlatform {
  /** Zapíše balíček do schránky sdílené s ostatními kartami (okny) aplikace. */
  write(clip: SharedClip): Promise<void>;
  /** Poslední balíček ve sdílené schránce; null = prázdná nebo nečitelná. */
  read(): Promise<SharedClip | null>;
  /** Dialog Uložit výběr do souboru; vrací název souboru, null = zrušeno. */
  saveFile(suggestedName: string, text: string): Promise<string | null>;
  /** Dialog Vložit ze souboru; vrací text souboru, null = zrušeno. */
  openFile(): Promise<string | null>;
}

/** Text balíčku; nečíslo (NaN) by JSON zapsal jako null – zápis se odmítne s cestou k hodnotě. */
export function serializeClipPackage(pkg: ClipPackage): string {
  const bad = nonFinitePath(pkg.model);
  if (bad) throw new Error(`Výběr nejde uložit: ${nonFiniteMessage(bad)}`);
  return JSON.stringify(pkg);
}

/** Navržený název souboru s výběrem („Schodiště z Zkouška.bimmod“). */
export function clipFileName(pkg: ClipPackage, what = 'Výběr'): string {
  const name = `${what} z ${pkg.source.projectName}`.replace(/[\\/:*?"<>|]+/g, '_').trim();
  return `${name}${CLIP_EXTENSION}`;
}

/** Schránka v paměti (testy, prostředí bez úložiště). */
export function memoryClipPlatform(): ClipPlatform & { file: string | null } {
  let shared: SharedClip | null = null;
  const p = {
    file: null as string | null,
    write: (clip: SharedClip) => ((shared = clip), Promise.resolve()),
    read: () => Promise.resolve(shared),
    saveFile: (name: string, text: string) => ((p.file = text), Promise.resolve(name)),
    openFile: () => Promise.resolve(p.file),
  };
  return p;
}
