// Uložení a načtení projektu jako JSON (základy 9, 13; rozhodnutí 17).
// Načtení projde migracemi podle SCHEMA_VERSION. Ruční uložení navíc vytvoří datovanou verzi.
import { dropUnusedOutlines } from '../cabinet/board-outline-block.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { withAllParts } from '../integrity/check-structure.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { nonFiniteMessage, nonFinitePath } from '../model/non-finite.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { siteProblem } from '../terrain/valid.ts';
import { linkLegacySlabs } from '../slab/migrate-v82.ts';
import { migrate, type Migrations } from './migrate.ts';
import { PROJECT_MIGRATIONS } from './migrations.ts';
import type { Platform } from './platform.ts';

export const PROJECT_FORMAT = 'bim-light-project';
export const PROJECT_EXTENSION = '.bim';

export { PROJECT_MIGRATIONS } from './migrations.ts';

/**
 * Text souboru projektu. Nečíslo (NaN, nekonečno) by JSON tiše zapsal jako `null` a soubor by byl poškozený,
 * proto se uložení odmítne výjimkou s cestou k hodnotě (revize 02-2). Záchranné stažení (`rescue`) uloží
 * i takový model – záchrana musí projít vždy (sekce 17a), nečíslo v ní bude `null`.
 */
export function serializeProject(model: Model, opts: { readonly rescue?: boolean } = {}): string {
  let bad = false;
  const check = (_key: string, v: unknown) => {
    if (typeof v === 'number' && !Number.isFinite(v)) bad = true;
    return v;
  };
  const text = JSON.stringify({ format: PROJECT_FORMAT, ...model }, opts.rescue ? undefined : check);
  if (bad) throw new Error(`Projekt nejde uložit: ${nonFiniteMessage(nonFinitePath(model) ?? '?')}`);
  return text;
}

export type LoadResult =
  | {
      readonly ok: true;
      readonly model: Model;
      readonly migratedFrom?: number;
      /** Porušení celistvosti nalezená při načtení (prázdné = v pořádku); model se kvůli nim nemění. */
      readonly issues: readonly IntegrityIssue[];
    }
  | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Kontrola tvaru po migraci (sekce 17a, revize 02-1): bez ní se výsledek nepoužije. Část modelu, která není
 * objekt, nebo záznam, který není objekt, se otevřít nedá (načte se starší verze). Chybějící část a odkazy
 * do prázdna otevření nebrání – ohlásí je kontrola celistvosti.
 */
function shapeProblem(m: Record<string, unknown>): string | null {
  const project = m['project'];
  if (!isRecord(project) || typeof project['id'] !== 'string' || typeof project['name'] !== 'string')
    return 'chybí údaje projektu';
  for (const part of RECORD_PARTS) {
    if (!(part in m)) continue;
    const rec = m[part];
    if (!isRecord(rec) || Object.values(rec).some((x) => !isRecord(x))) return `poškozená část „${part}“`;
  }
  for (const part of ['display', 'joinPriorities', 'elevationsAround'])
    if (part in m && !isRecord(m[part])) return `poškozená část „${part}“`;
  const lists = m['setHidden'] ?? {};
  if (!isRecord(lists) || !Object.values(lists).every(Array.isArray)) return 'poškozená část „setHidden“';
  if ('site' in m && siteProblem(m['site'])) return 'poškozená část „site“';
  if (!isRecord(m['display'])) return 'chybí nastavení zobrazení';
  if (!isRecord(m['views']) || Object.keys(m['views']).length === 0) return 'projekt nemá žádný pohled';
  return null;
}

/**
 * Kontrola celistvosti načteného modelu (vzor Revit Audit): soubor se otevře i s porušením a seznam řekne,
 * co je poškozené. Nic se nemaže ani neopravuje; jen chybějící část modelu se doplní prázdná, aby šel
 * projekt vůbec otevřít (a je v seznamu).
 */
function audited(raw: Model): { model: Model; issues: readonly IntegrityIssue[] } | string {
  try {
    return { model: linkedSlabs(withAllParts(raw).model), issues: checkIntegrity(raw) };
  } catch (e) {
    return `kontrola modelu selhala: ${e instanceof Error ? e.message : String(e)}`;
  }
}

/** Desky ze starší verze dostanou vazby hran podle dotyku (slab/migrate-v82.ts); chyba načtení nebrání. */
function linkedSlabs(m: Model): Model {
  try {
    return linkLegacySlabs(m);
  } catch {
    return m;
  }
}

/** Proč text nejde přečíst: prázdný, useknutý projekt (nedokončené stažení, plný disk), nebo něco cizího. */
function unreadable(text: string): string {
  if (!text.trim()) return 'Soubor je prázdný';
  // Samé nuly nechá na disku výpadek proudu uprostřed zápisu.
  if (text.slice(0, 200).includes(`"${PROJECT_FORMAT}"`) || !/[^\0]/.test(text))
    return 'Soubor je neúplný nebo poškozený. Otevři jeho zálohu nebo starší verzi projektu';
  return 'Soubor není projekt BIM-light';
}

/** Značka pořadí bajtů, kterou přidá Poznámkový blok, k obsahu nepatří. */
const readJson = (text: string): unknown => JSON.parse(text.replace(/^\ufeff/, ''));

export function parseProject(text: string, migrations: Migrations = PROJECT_MIGRATIONS): LoadResult {
  let raw: unknown;
  try {
    raw = readJson(text);
  } catch {
    return { ok: false, error: unreadable(text) };
  }
  if (
    typeof raw !== 'object' ||
    raw === null ||
    (raw as Record<string, unknown>)['format'] !== PROJECT_FORMAT
  ) {
    return { ok: false, error: 'Soubor není projekt BIM-light' };
  }
  const { format: _format, ...body } = raw as Record<string, unknown>;
  let result: ReturnType<typeof migrate>;
  try {
    // Migrace běží nad kopií z JSON.parse: původní text (soubor, verze v úložišti) se nemění.
    result = migrate(body, SCHEMA_VERSION, migrations);
  } catch (e) {
    return {
      ok: false,
      error: `Převod na novou verzi selhal (${e instanceof Error ? e.message : String(e)})`,
    };
  }
  if (!result.ok) return { ok: false, error: result.error };
  const problem = shapeProblem(result.data);
  if (problem) return { ok: false, error: `Soubor je poškozený (${problem})` };
  const from = result.applied[0];
  const audit = audited(dropUnusedOutlines(result.data as unknown as Model));
  if (typeof audit === 'string') return { ok: false, error: `Soubor je poškozený (${audit})` };
  return from === undefined ? { ok: true, ...audit } : { ok: true, ...audit, migratedFrom: from };
}

/** Formát dat uloženého projektu; undefined = text není projekt BIM-light. */
export function projectSchema(text: string): number | undefined {
  try {
    const raw = readJson(text);
    if (!isRecord(raw) || raw['format'] !== PROJECT_FORMAT) return undefined;
    const v = raw['schemaVersion'];
    return typeof v === 'number' ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Název souboru bez přípony. */
export const baseOfFile = (name: string) =>
  name.toLowerCase().endsWith(PROJECT_EXTENSION) ? name.slice(0, -PROJECT_EXTENSION.length) : name;

/** Název zálohy souboru ze staršího formátu: „Dům – před převodem (formát 186).bim“. */
export const backupFileName = (name: string, schema: number): string =>
  `${name.replace(/\.(bim|json)$/i, '')} – před převodem (formát ${schema})${PROJECT_EXTENSION}`;

const pad = (n: number) => String(n).padStart(2, '0');

/** Název datované verze, např. „Projekt_2026-11-21_0915.bim“ (jako v AutoCADu). */
export function versionedFileName(baseName: string, date: Date): string {
  const d = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${baseName}_${d}_${pad(date.getHours())}${pad(date.getMinutes())}${PROJECT_EXTENSION}`;
}

/** Ruční uložení: hlavní soubor + datovaná verze ve složce verzí. */
export async function saveProject(
  platform: Platform,
  model: Model,
  target: { dir: string; baseName: string; versionsDir?: string },
): Promise<{ main: string; version: string }> {
  const text = serializeProject(model);
  const main = `${target.dir}/${target.baseName}${PROJECT_EXTENSION}`;
  const version = `${target.versionsDir ?? target.dir}/${versionedFileName(target.baseName, platform.now())}`;
  await platform.writeTextAtomic(main, text);
  await platform.writeTextAtomic(version, text);
  return { main, version };
}

export async function openProject(platform: Platform, path: string): Promise<LoadResult> {
  return parseProject(await platform.readText(path));
}
