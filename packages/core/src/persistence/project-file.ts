// Uložení a načtení projektu jako JSON (základy 9, 13; rozhodnutí 17).
// Načtení projde migracemi podle SCHEMA_VERSION. Ruční uložení navíc vytvoří datovanou verzi.
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { migrate, type Migrations } from './migrate.ts';
import { PROJECT_MIGRATIONS } from './migrations.ts';
import type { Platform } from './platform.ts';

export const PROJECT_FORMAT = 'bim-light-project';
export const PROJECT_EXTENSION = '.bim';

export { PROJECT_MIGRATIONS } from './migrations.ts';

export function serializeProject(model: Model): string {
  return JSON.stringify({ format: PROJECT_FORMAT, ...model });
}

export type LoadResult =
  | { readonly ok: true; readonly model: Model; readonly migratedFrom?: number }
  | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Kontrola tvaru po migraci (sekce 17a): bez ní se výsledek nepoužije. */
function shapeProblem(m: Record<string, unknown>): string | null {
  const project = m['project'];
  if (!isRecord(project) || typeof project['id'] !== 'string' || typeof project['name'] !== 'string')
    return 'chybí údaje projektu';
  for (const part of ['buildings', 'storeys', 'elements', 'views', 'wallTypes'])
    if (part in m && !isRecord(m[part])) return `poškozená část „${part}“`;
  if (!isRecord(m['views']) || Object.keys(m['views']).length === 0) return 'projekt nemá žádný pohled';
  return null;
}

export function parseProject(text: string, migrations: Migrations = PROJECT_MIGRATIONS): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Soubor není platný JSON' };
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
  const model = result.data as unknown as Model;
  return from === undefined ? { ok: true, model } : { ok: true, model, migratedFrom: from };
}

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
