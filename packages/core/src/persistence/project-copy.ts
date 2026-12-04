// Kopie souboru projektu (revize 02-3). Projekt má v prohlížeči klíč = GlobalId projektu (STAV-ukladani,
// Rozhodl Code 3). Kopie souboru na disku („Dům A.bim“ → „Dům B.bim“) má stejné id; bez rozpoznání by oba
// soubory sdílely jednu řadu verzí, nabídku obnovy i zapamatovaný soubor. Jako Revit u kopie centrálního
// souboru: soubor, jehož projekt v prohlížeči patří jinému souboru, se otevře jako nový projekt (nové id).
import { createGlobalId, type IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ProjectArchive } from './project-archive.ts';
import { PROJECT_EXTENSION } from './project-file.ts';

/** Název pro porovnání: bez přípony, malými písmeny, bez přípony stažení „ (1)“ (prohlížeč bez souborového API). */
function sameFileKey(name: string): string {
  const low = name.trim().toLowerCase();
  const base = low.endsWith(PROJECT_EXTENSION) ? low.slice(0, -PROJECT_EXTENSION.length) : low;
  return base.replace(/\s*\(\d+\)$/, '').trim();
}

/**
 * Název souboru, kterému projekt v prohlížeči patří, když otevíraný soubor je jeho kopie; jinak undefined.
 * Projekt bez souboru (ukázka, nový, záchranné stažení před prvním uložením) kopii nemá.
 */
export async function copiedFrom(
  archive: ProjectArchive,
  projectId: string,
  fileName: string,
): Promise<string | undefined> {
  const meta = await archive.store.getMeta(projectId).catch(() => undefined);
  if (!meta?.fileName) return undefined;
  return sameFileKey(meta.fileName) === sameFileKey(fileName) ? undefined : meta.fileName;
}

/** Kopie projektu s novým id; původní text souboru dostane totéž id (verze „původní“ / „otevřená“). */
export function asCopy(
  model: Model,
  text: string,
  newId: IdGenerator = () => createGlobalId(),
): { model: Model; text: string } {
  const id = newId();
  const raw = JSON.parse(text) as { project: Record<string, unknown> };
  return {
    model: { ...model, project: { ...model.project, id } },
    text: JSON.stringify({ ...raw, project: { ...raw.project, id } }),
  };
}
