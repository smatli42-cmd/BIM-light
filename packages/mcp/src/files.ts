// Soubor projektu pro most k AI (etapa K0): jediné místo, kde se čte a zapisuje disk (základy 9, 13 – jádro
// soubory nezná). Formát je týž jako při uložení na webu (serializeProject, přípona .bim), takže výsledek jde
// otevřít v aplikaci přes Soubor › Otevřít. Server pracuje jen se souborem, který mu klient zadá.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, isAbsolute, resolve } from 'node:path';
import {
  buildSample,
  createEmptyProject,
  createGlobalId,
  findSample,
  parseProject,
  serializeProject,
  type Model,
} from '@bim-light/core';

/** Přípony, které server otevře; zapisuje jen .bim (a .json, když byl takový soubor otevřen). */
const OPEN_EXT = new Set(['.bim', '.json']);

export class FileError extends Error {}

/** Cesta pro porovnání: Windows nerozlišuje velikost písmen ani druh lomítka (D:\\Dum.bim = D:/dum.bim). */
export const pathKey = (path: string): string => {
  const full = resolve(path);
  return process.platform === 'win32' ? full.toLowerCase() : full;
};

/** Otisk obsahu souboru; null = soubor není. Podle něj most pozná, že ho mezitím uložil někdo jiný. */
export const fileStamp = (path: string): string | null =>
  existsSync(path) ? createHash('sha1').update(readFileSync(path)).digest('hex') : null;

function checkPath(path: string): string {
  if (!isAbsolute(path)) throw new FileError(`Cesta musí být úplná (např. D:/projekty/dum.bim): ${path}`);
  const ext = extname(path).toLowerCase();
  if (!OPEN_EXT.has(ext)) throw new FileError(`Soubor projektu musí mít příponu .bim (nebo .json): ${path}`);
  return path;
}

/** Cesta k novému souboru projektu: úplná, .bim, ještě neexistuje. */
export function checkNewPath(path: string): string {
  checkPath(path);
  if (existsSync(path)) throw new FileError(`Soubor už existuje – otevři ho project_open: ${path}`);
  return path;
}

/** Název souboru bez přípony (název nového projektu). */
export const baseName = (path: string) => basename(path, extname(path));

export interface Opened {
  readonly model: Model;
  readonly path: string;
  readonly created: boolean;
  readonly migratedFrom?: number | undefined;
  readonly issues: number;
}

/** Nový projekt: prázdný, nebo ukázka z aplikace (?ukazka=…) postavená příkazy. */
function newModel(name: string, sample?: string): Model {
  if (!sample) return createEmptyProject(() => createGlobalId(), name);
  const s = findSample(sample);
  if (!s)
    throw new FileError(`Ukázka „${sample}“ neexistuje (klíč z adresy ?ukazka=…, např. schodiste-ai-hala)`);
  return buildSample(s, () => createGlobalId());
}

/** Otevře soubor projektu; s `create` založí nový (prázdný nebo z ukázky) a hned ho zapíše. */
export function openProject(path: string, opts: { create?: boolean; sample?: string }): Opened {
  checkPath(path);
  if (opts.create) {
    if (existsSync(path)) throw new FileError(`Soubor už existuje – otevři ho bez create: ${path}`);
    const model = newModel(basename(path, extname(path)), opts.sample);
    writeProject(path, model);
    return { model, path, created: true, issues: 0 };
  }
  if (opts.sample) throw new FileError('sample jde jen s create: true (nový soubor z ukázky)');
  if (!existsSync(path)) throw new FileError(`Soubor neexistuje: ${path} (nový založí create: true)`);
  const r = parseProject(readFileSync(path, 'utf8'));
  if (!r.ok) throw new FileError(`${basename(path)}: ${r.error}`);
  return { model: r.model, path, created: false, migratedFrom: r.migratedFrom, issues: r.issues.length };
}

/** Zapíše projekt: nejdřív do dočasného souboru vedle, pak přejmenuje (při chybě zůstane původní soubor). */
export function writeProject(path: string, model: Model) {
  checkPath(path);
  const tmp = `${path}.ukladani`;
  try {
    writeFileSync(tmp, serializeProject(model), 'utf8');
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw new FileError(`Zápis ${path} selhal: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Cíl uložení: otevřený soubor, nebo nový. Jiný existující soubor jen s overwrite a jen projekt BIM-light
 *  (soubor .json, který není projekt – např. package.json – se nepřepíše nikdy). */
export function saveTarget(current: string, given: string | undefined, overwrite: boolean): string {
  if (!given || (current && pathKey(given) === pathKey(current))) return current;
  checkPath(given);
  if (!existsSync(given)) return given;
  if (!overwrite) throw new FileError(`Soubor ${given} už existuje – přepsat jen s overwrite: true`);
  if (!parseProject(readFileSync(given, 'utf8')).ok)
    throw new FileError(`Soubor ${given} není projekt BIM-light – nepřepíšu ho; zvol jinou cestu`);
  return given;
}
