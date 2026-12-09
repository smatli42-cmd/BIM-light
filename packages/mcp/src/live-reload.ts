// Soubor vs. připojený program (oprava 2026-12-09, hlášení uživatele): AI v okně připojeném k programu otevřela
// soubor a změny se v programu neukázaly. Proto (1) project_open / project_newFromTemplate při připojené stránce
// dostane varování a (2) po project_save most pošle soubor stránce, která má otevřený týž projekt (GlobalId),
// a ta ho načte jako Soubor › Otevřít. Výsledek uložení řekne AI, jestli se program načetl.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { LIVE_RELOAD_REFUSED, LIVE_RELOAD_TOOL, type LiveReloadArgs } from '@bim-light/core';
import type { LivePages } from './live-pages.ts';
import type { McpResult } from './result.ts';

/** Jak dlouho čekat na stránku při načtení (uživatel může odpovídat na dotaz o neuložených změnách). */
export const RELOAD_TIMEOUT_MS = 300_000;

export const LIVE_WARNING =
  'Přepnuto na soubor; změny se v programu neukážou. Pro práci v programu app_use (soubor otevírej jen na ' +
  'výslovný pokyn uživatele). Když program má otevřený týž projekt, po project_save se sám načte.';

const OPEN_IN_APP = 'Řekni uživateli: v BIM-light Soubor › Otevřít a vyber uložený soubor.';

/** Doplní pole do JSON výsledku nástroje (první textový obsah). */
export function withField(r: McpResult, key: string, value: unknown): McpResult {
  const i = r.content.findIndex((c) => c.type === 'text');
  const c = r.content[i];
  if (r.isError || !c || c.type !== 'text') return r;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(c.text) as Record<string, unknown>;
  } catch {
    return r;
  }
  const data = { ...parsed, [key]: value };
  const content = [...r.content];
  content[i] = { type: 'text', text: JSON.stringify(data) };
  return { ...r, content };
}

/**
 * Po uložení souboru: stránka s týmž projektem (GlobalId) ho načte. Vrátí pole `program` pro výsledek
 * project_save, nebo null, když žádná stránka není připojená.
 */
export async function reloadPages(pages: LivePages, projectId: string, path: string) {
  const apps = pages.list();
  if (!apps.length) return null;
  const same = apps.find((a) => a.projectId === projectId);
  if (!same) {
    const older = apps.some((a) => !a.projectId);
    return {
      reloaded: false,
      reason: older
        ? 'Stránka je starší verze a načíst soubor neumí.'
        : 'V programu je otevřený jiný projekt.',
      tellUser: OPEN_IN_APP,
    };
  }
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { reloaded: false, reason: `Soubor se nepodařilo přečíst: ${why}`, tellUser: OPEN_IN_APP };
  }
  const args: LiveReloadArgs = { fileName: basename(path), text, projectId };
  const r = await pages.call(same.appId, LIVE_RELOAD_TOOL, { ...args }, RELOAD_TIMEOUT_MS);
  if (r.ok) return { reloaded: true, appId: same.appId, ...(r.data as object) };
  const code = r.error?.code ?? 'error';
  if (code === LIVE_RELOAD_REFUSED)
    return {
      reloaded: false,
      refused: true,
      reason: 'Uživatel odmítl načíst soubor (měl v programu neuložené změny).',
      tellUser: 'Soubor je uložený; v programu zůstal jeho stav. Zeptej se uživatele, jak pokračovat.',
    };
  if (code === 'unknown-tool')
    return {
      reloaded: false,
      reason: 'Stránka je starší verze a načíst soubor neumí.',
      tellUser: OPEN_IN_APP,
    };
  return { reloaded: false, reason: r.error?.message ?? 'Chyba stránky', tellUser: OPEN_IN_APP };
}
