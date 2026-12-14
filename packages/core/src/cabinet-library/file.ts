// Soubor položky knihovny skříní `.bimskr` a export knihovny `.bimskrine` (STAV-nabytek-knihovna, Rozhodl
// Code 2): JSON { format, id, name, set, version, savedAt, schemaVersion, package }. Balíček projde stejnou
// kontrolou a migrací jako schránka mezi projekty (základy 9, 35); chyba = odmítnutí s důvodem, nic se nemění.
import { cabinetBox } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { serializeClipPackage } from '../clipboard/platform.ts';
import { readClipPackage } from '../clipboard/read.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import { CommandFailure } from '../commands/types.ts';
import { SCHEMA_VERSION } from '../model/types.ts';
import {
  CABINET_ENTRY_FORMAT,
  CABINET_LIBRARY_FORMAT,
  type CabinetEntry,
  type CabinetEntryMeta,
  type CabinetEntrySummary,
} from './types.ts';

export type CabinetEntryLoad =
  { readonly ok: true; readonly entry: CabinetEntry } | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Hlavička z objektu souboru; chybná pole = null. */
function readMeta(raw: Record<string, unknown>): CabinetEntryMeta | null {
  const { id, name, set, version, savedAt } = raw;
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim()) return null;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  return {
    id,
    name,
    set: typeof set === 'string' ? set : '',
    version,
    savedAt: typeof savedAt === 'string' ? savedAt : '',
  };
}

/** Jediná skříň balíčku (ostatní prvky jsou její spotřebiče). */
export function entryCabinet(pkg: ClipPackage): Cabinet {
  const id = pkg.selection.cabinetIds?.[0];
  const c = id ? pkg.model.cabinets?.[id] : undefined;
  if (!c || (pkg.selection.cabinetIds?.length ?? 0) !== 1)
    throw new CommandFailure('invalid-params', 'Položka knihovny skříní nenese právě jednu skříň');
  return c;
}

/** Objekt položky do JSON (nečíslo v modelu odmítne jako uložení projektu). */
export function entryObject(e: CabinetEntry): Record<string, unknown> {
  const { package: pkg, ...meta } = e;
  return {
    format: CABINET_ENTRY_FORMAT,
    ...meta,
    schemaVersion: pkg.model.schemaVersion,
    package: JSON.parse(serializeClipPackage(pkg)) as unknown,
  };
}

export const serializeCabinetEntry = (e: CabinetEntry): string => JSON.stringify(entryObject(e));

/** Položka ze souboru (text nebo rozebraný JSON); balíček projde migrací. */
export function parseCabinetEntry(input: unknown): CabinetEntryLoad {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Soubor není platný JSON' };
    }
  }
  if (!isRecord(raw) || raw['format'] !== CABINET_ENTRY_FORMAT)
    return { ok: false, error: 'Soubor není skříň z knihovny BIM-light' };
  const meta = readMeta(raw);
  if (!meta) return { ok: false, error: 'Skříň v knihovně je poškozená (chybí id, název nebo verze)' };
  try {
    const pkg = readClipPackage(raw['package']);
    entryCabinet(pkg);
    return { ok: true, entry: { ...meta, package: pkg } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: `Skříň „${meta.name}“: ${msg}` };
  }
}

/** Jen hlavička bez migrace (rychlý seznam); null = nečitelný soubor. */
export function peekCabinetEntry(text: string): (CabinetEntryMeta & { schemaVersion: number }) | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw['format'] !== CABINET_ENTRY_FORMAT) return null;
    const meta = readMeta(raw);
    const v = raw['schemaVersion'];
    return meta ? { ...meta, schemaVersion: typeof v === 'number' ? v : SCHEMA_VERSION } : null;
  } catch {
    return null;
  }
}

/** Text exportu knihovny nebo sady. */
export function serializeCabinetLibrary(entries: readonly CabinetEntry[]): string {
  return JSON.stringify({ format: CABINET_LIBRARY_FORMAT, entries: entries.map(entryObject) });
}

export interface CabinetLibraryLoad {
  readonly entries: readonly CabinetEntry[];
  /** Nečitelné položky s důvodem (ostatní se načtou). */
  readonly broken: readonly string[];
}

/**
 * Export knihovny (nebo jedna položka, nebo pole položek) → položky. Celý soubor nečitelný = chyba
 * (CommandFailure); jednotlivé poškozené položky jdou do `broken`.
 */
export function parseCabinetLibrary(input: unknown): CabinetLibraryLoad {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      throw new CommandFailure('invalid-params', 'Soubor knihovny skříní není platný JSON');
    }
  }
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && raw['format'] === CABINET_LIBRARY_FORMAT && Array.isArray(raw['entries'])
      ? (raw['entries'] as unknown[])
      : isRecord(raw) && raw['format'] === CABINET_ENTRY_FORMAT
        ? [raw]
        : null;
  if (!list) throw new CommandFailure('invalid-params', 'Soubor není knihovna skříní BIM-light');
  const entries: CabinetEntry[] = [];
  const broken: string[] = [];
  for (const item of list) {
    const r = parseCabinetEntry(item);
    if (r.ok) entries.push(r.entry);
    else broken.push(r.error);
  }
  return { entries, broken };
}

/** Souhrn položky: rozměry skříně, výška nad podlahou a spotřebiče v přihrádkách. */
export function summarizeCabinetEntry(e: CabinetEntry): CabinetEntrySummary {
  const { package: pkg, ...meta } = e;
  const c = entryCabinet(pkg);
  const box = cabinetBox(c);
  const k = c.corpus;
  const appliances = Object.values(pkg.model.items ?? {})
    .filter((it) => it.host?.cabinetId === c.id)
    .map((it) => pkg.model.itemTypes?.[it.typeId]?.name ?? it.typeId);
  return {
    ...meta,
    cabinet: [c.mark, c.name].filter(Boolean).join(' '),
    size: {
      width: Math.round(k?.width ?? box.dx),
      height: Math.round(k?.height ?? box.dz),
      depth: Math.round(k?.depth ?? box.dy),
    },
    elevation: c.elevation,
    appliances,
  };
}
