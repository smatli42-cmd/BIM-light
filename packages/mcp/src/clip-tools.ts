// Nástroje mostu pro kopii mezi projekty (docs/STAV-kopie-mezi-projekty.md): výběr z otevřeného projektu do
// souboru .bimmod a vložení souboru do jiného projektu – např. schodiště ze zkušebního projektu do skutečného.
// Balíček sestaví a vloží jádro (dotaz clipboard.pack, příkaz clipboard.paste); tady je jen disk (základ 13).
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname, isAbsolute } from 'node:path';
import {
  CLIP_EXTENSION,
  serializeClipPackage,
  withToolNames,
  type AiSession,
  type ClipPackage,
  type ToolDescription,
  type ToolReply,
} from '@bim-light/core';
import { FileError } from './files.ts';
import { error, text, type McpResult } from './result.ts';

const PATH = { type: 'string', description: `úplná cesta k souboru s výběrem (${CLIP_EXTENSION})` } as const;

export const CLIP_TOOLS: readonly ToolDescription[] = [
  {
    name: 'clipboard.saveFile',
    description:
      'Uloží prvky otevřeného projektu do souboru s výběrem (.bimmod) i se vším, na čem závisejí: typy, ' +
      'skladby, materiály, šrafy, sady pravidel; otvory ve stěnách a zábradlí schodiště jdou s nimi. ' +
      'ids = id prvků libovolného druhu (schodiště, stěny, místnosti…). Okno bez stěny nebo zábradlí bez ' +
      'schodiště odmítne. Pak otevři cílový projekt (project_open) a vlož clipboard_pasteFile.',
    inputSchema: {
      type: 'object',
      properties: {
        path: PATH,
        ids: { type: 'array', items: { type: 'string' }, description: 'id prvků k uložení' },
        overwrite: { type: 'boolean', description: 'přepsat existující soubor s výběrem' },
      },
      required: ['path', 'ids'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ path: 'D:/projekty/schodiste.bimmod', ids: ['STAIR_ID'] }],
  },
  {
    name: 'clipboard.pasteFile',
    description:
      'Vloží soubor s výběrem (.bimmod z clipboard_saveFile nebo z webu: Soubor › Uložit výběr do souboru…) ' +
      'do otevřeného projektu na podlaží storeyId. point = kam přijde základní bod výběru (střed obálky), ' +
      'vector = posun proti poloze ve zdroji, bez obou na stejné místo. Prvky dostanou nová id, výšky zůstanou ' +
      'vůči podlaží stejné. Typy a materiály se stejným obsahem se použijí z projektu, jinak se přidají ' +
      '(při shodném názvu jako „Název (2)“) – výsledek vrátí v definitions. Jeden krok Zpět; dryRun = nanečisto.',
    inputSchema: {
      type: 'object',
      properties: {
        path: PATH,
        storeyId: { type: 'string', description: 'cílové podlaží (project_summary)' },
        point: {
          type: 'object',
          description: 'bod v mm',
          properties: { x: { type: 'number' }, y: { type: 'number' } },
          required: ['x', 'y'],
        },
        vector: {
          type: 'object',
          description: 'posun v mm',
          properties: { x: { type: 'number' }, y: { type: 'number' } },
          required: ['x', 'y'],
        },
        dryRun: { type: 'boolean', description: 'nanečisto: vrátí rozdíl, model nezmění' },
      },
      required: ['path', 'storeyId'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { path: 'D:/projekty/schodiste.bimmod', storeyId: 'STOREY_ID', point: { x: 2500, y: 1200 } },
      { path: 'D:/projekty/schodiste.bimmod', storeyId: 'STOREY_ID' },
    ],
  },
];

/** Nástroje jádra, které most volá za nástroje souboru (AI je přímo nevidí – balíček je velký). */
export const CLIP_CORE_TOOLS = ['clipboard.pack', 'clipboard.paste', 'clipboard.inspect'] as const;

export function checkClipPath(path: string): string {
  if (!isAbsolute(path))
    throw new FileError(`Cesta musí být úplná (např. D:/projekty/schodiste.bimmod): ${path}`);
  if (extname(path).toLowerCase() !== CLIP_EXTENSION)
    throw new FileError(`Soubor s výběrem musí mít příponu ${CLIP_EXTENSION}: ${path}`);
  return path;
}

/** Zapíše balíček (dočasný soubor → přejmenování); existující soubor jen s overwrite. */
export function writeClipFile(path: string, pkg: ClipPackage, overwrite: boolean): void {
  checkClipPath(path);
  if (existsSync(path) && !overwrite)
    throw new FileError(`Soubor ${path} už existuje – přepsat jen s overwrite: true`);
  const tmp = `${path}.ukladani`;
  try {
    writeFileSync(tmp, serializeClipPackage(pkg), 'utf8');
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw new FileError(`Zápis ${path} selhal: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Přečte soubor s výběrem jako objekt (tvar a verzi zkontroluje jádro při vložení). */
export function readClipFile(path: string): unknown {
  checkClipPath(path);
  if (!existsSync(path)) throw new FileError(`Soubor neexistuje: ${path}`);
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
  } catch {
    throw new FileError(`Soubor ${path} není výběr BIM-light (není to JSON)`);
  }
}

const failed = (r: ToolReply): McpResult => error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');

/** Výběr do souboru .bimmod (kopie mezi projekty). */
export function clipSave(session: AiSession, args: Record<string, unknown>): McpResult {
  const path = checkClipPath(String(args['path'] ?? ''));
  const r = session.call('clipboard.pack', { ids: args['ids'] ?? [] });
  if (!r.ok) return failed(r);
  const pkg = r.data as ClipPackage;
  writeClipFile(path, pkg, args['overwrite'] === true);
  const kinds = Object.fromEntries(Object.entries(pkg.selection).map(([k, v]) => [k, v?.length ?? 0]));
  const hint = 'Otevři cílový projekt (project_open) a vlož clipboard_pasteFile {path, storeyId, point}.';
  return { content: [text({ saved: path, from: pkg.source.projectName, selection: kinds, hint })] };
}

/** Soubor .bimmod do otevřeného projektu (jeden zápis = jeden krok Zpět, v dávce její součást). */
export function clipPaste(
  session: AiSession,
  args: Record<string, unknown>,
  known: ReadonlySet<string>,
): McpResult {
  const { path, ...rest } = args;
  const pkg = readClipFile(String(path ?? ''));
  const info = session.call('clipboard.inspect', { package: pkg });
  if (!info.ok) return failed(info);
  const r = session.call('clipboard.paste', { ...rest, package: pkg });
  if (!r.ok) return failed(r);
  const { definitions, source } = info.data as { definitions: unknown; source: unknown };
  const data = { ...(r.data as object), source, definitions };
  return { content: [text(withToolNames(data, known))] };
}
